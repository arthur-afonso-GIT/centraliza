from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from uuid import uuid4

from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connections
from django.test import skipUnlessDBFeature
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase, APITransactionTestCase

from chats.models import AlteracaoMensagem, AnexoConversa, Conversa, MensagemConversa
from usuarios.models import Equipe, Usuario


def participantes():
    equipe = Equipe.objects.create(nome="Equipe de testes")
    autor = Usuario.objects.create_user(username="autor", perfil="inspetor", equipe=equipe)
    gestor = Usuario.objects.create_user(username="gestor", perfil="gestor", equipe=equipe)
    conversa = Conversa.objects.create(titulo="Relatórios", equipe=equipe, criador=autor)
    conversa.participantes.set([autor, gestor])
    return conversa, autor, gestor


class AlteracoesMensagemTest(APITestCase):
    def setUp(self):
        self.conversa, self.autor, self.gestor = participantes()
        self.client.force_authenticate(self.autor)
        self.url = f"/api/conversas/{self.conversa.pk}/"
        self.client_id = str(uuid4())
        self.original = {"texto": "Relatório confidencial", "client_id": self.client_id}
        envio = self.client.post(self.url + "mensagens/", self.original, format="json")
        self.assertEqual(envio.status_code, 201)
        self.mensagem_id = envio.data["id"]
        self.mensagem_url = self.url + f"mensagens/{self.mensagem_id}/"

    def test_edita_e_remove_sem_reexpor_texto_ao_participante(self):
        cursor = self.client.get(self.url).data["cursor_alteracoes"]
        edicao = self.client.patch(self.mensagem_url, {"versao": 0, "texto": "Texto corrigido"}, format="json")
        self.assertEqual(edicao.status_code, 200)
        self.assertEqual(edicao.data["versao"], 1)
        self.assertIsNotNone(edicao.data["editada_em"])

        self.client.force_authenticate(self.gestor)
        delta = self.client.get(self.url, {"apos": self.mensagem_id, "alteracoes_apos": cursor}).data
        self.assertEqual(delta["mensagens"], [])
        self.assertEqual(delta["mensagens_alteradas"], [edicao.data])
        self.assertEqual(delta["ultima_mensagem"], "Texto corrigido")
        self.assertNotIn("Relatório confidencial", str(delta))

        self.client.force_authenticate(self.autor)
        removida = self.client.delete(self.mensagem_url, {"versao": 1}, format="json")
        self.assertEqual(removida.status_code, 200)
        self.assertEqual(removida.data["texto"], "")
        self.assertIsNotNone(removida.data["removida_em"])
        self.assertEqual(self.client.patch(self.mensagem_url, {"versao": 2, "texto": "Reativar"}, format="json").status_code, 409)

        # O reenvio idempotente não recria o texto original.
        repeticao = self.client.post(self.url + "mensagens/", self.original, format="json")
        self.assertEqual(repeticao.status_code, 200)
        self.assertEqual(repeticao.data, removida.data)
        self.assertEqual(self.client.get(self.url, {"palavra": "corrigido"}).data["mensagens"], [])

        self.client.force_authenticate(self.gestor)
        detalhe = self.client.get(self.url).data
        self.assertEqual(detalhe["ultima_mensagem"], "Mensagem removida")
        self.assertEqual(detalhe["mensagens"], [removida.data])
        trilha = AlteracaoMensagem.objects.order_by("versao")
        self.assertEqual(list(trilha.values_list("tipo", "texto_anterior", "autor_id")), [
            ("edicao", self.original["texto"], self.autor.pk),
            ("remocao", "Texto corrigido", self.autor.pk),
        ])

    def test_citacao_mostra_texto_atual_e_depois_indica_remocao(self):
        self.client.force_authenticate(self.gestor)
        resposta = self.client.post(self.url + "mensagens/", {
            "texto": "Recebido", "resposta_a_id": self.mensagem_id,
        }, format="json")
        self.assertEqual(resposta.status_code, 201)

        self.client.force_authenticate(self.autor)
        self.client.patch(self.mensagem_url, {"versao": 0, "texto": "Corrigida"}, format="json")
        self.assertEqual(self.client.get(self.url).data["mensagens"][-1]["resposta_a"]["trecho"], "Corrigida")
        self.client.delete(self.mensagem_url, {"versao": 1}, format="json")
        citacao = self.client.get(self.url).data["mensagens"][-1]["resposta_a"]
        self.assertEqual(citacao["id"], self.mensagem_id)
        self.assertEqual(citacao["trecho"], "Mensagem removida")

    def test_gestor_nao_altera_mensagem_alheia_e_autor_perde_acesso_ao_sair(self):
        self.client.force_authenticate(self.gestor)
        self.assertEqual(self.client.patch(self.mensagem_url, {"versao": 0, "texto": "Alheia"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(self.mensagem_url, {"versao": 0}, format="json").status_code, 403)
        self.conversa.participantes.remove(self.autor)
        self.client.force_authenticate(self.autor)
        self.assertEqual(self.client.delete(self.mensagem_url, {"versao": 0}, format="json").status_code, 404)
        self.assertFalse(AlteracaoMensagem.objects.exists())

    def test_recusa_versao_desatualizada_e_respeita_janela(self):
        primeira = self.client.patch(self.mensagem_url, {"versao": 0, "texto": "Primeira edição"}, format="json")
        self.assertEqual(primeira.status_code, 200)
        conflito = self.client.delete(self.mensagem_url, {"versao": 0}, format="json")
        self.assertEqual(conflito.status_code, 409)
        self.assertEqual(conflito.data["mensagem"], primeira.data)

        MensagemConversa.objects.filter(pk=self.mensagem_id).update(criada_em=timezone.now() - timedelta(minutes=15))
        self.assertEqual(self.client.patch(self.mensagem_url, {"versao": 1, "texto": "Fora do prazo"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(self.mensagem_url, {"versao": 1}, format="json").status_code, 403)
        self.assertEqual(AlteracaoMensagem.objects.count(), 1)

    def test_remover_mensagem_revoga_download_e_mantem_metadados(self):
        arquivo = SimpleUploadedFile("relatorio.pdf", b"%PDF-1.4\nrelatorio", content_type="application/pdf")
        with self.settings(STORAGES={"default": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}):
            envio = self.client.post(self.url + "mensagens/", {"arquivo": arquivo}, format="multipart")
            self.assertEqual(envio.status_code, 201)
            url = envio.data["anexo"]["download_url"]
            msg_url = self.url + f"mensagens/{envio.data['id']}/"
            download = self.client.get(url)
            self.assertEqual(download.status_code, 200)
            download.close()
            removida = self.client.delete(msg_url, {"versao": 0}, format="json")
            self.assertEqual(removida.status_code, 200)
            self.assertIsNone(removida.data["anexo"])
            self.client.force_authenticate(self.gestor)
            self.assertEqual(self.client.get(url).status_code, 404)
            anexo = AnexoConversa.objects.get(pk=envio.data["anexo"]["id"])
            self.assertEqual(anexo.removido_por, self.autor)
            self.assertTrue(anexo.arquivo.storage.exists(anexo.arquivo.name))


class AlteracoesConcorrentesTest(APITransactionTestCase):
    @skipUnlessDBFeature("has_select_for_update")
    def test_edicao_e_remocao_simultaneas_na_mesma_versao(self):
        conversa, autor, _ = participantes()
        mensagem = MensagemConversa.objects.create(conversa=conversa, autor=autor, texto="Original")
        url = f"/api/conversas/{conversa.pk}/mensagens/{mensagem.pk}/"
        barreira = Barrier(2, timeout=10)

        def alterar(metodo, dados):
            client = APIClient()
            client.force_authenticate(autor)
            try:
                barreira.wait()
                return getattr(client, metodo)(url, dados, format="json").status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            edicao = pool.submit(alterar, "patch", {"versao": 0, "texto": "Editada"})
            remocao = pool.submit(alterar, "delete", {"versao": 0})
            self.assertCountEqual([edicao.result(timeout=15), remocao.result(timeout=15)], [200, 409])
        mensagem.refresh_from_db()
        self.assertEqual(mensagem.versao, 1)
        alteracao = AlteracaoMensagem.objects.get(mensagem=mensagem)
        self.assertEqual(alteracao.texto_anterior, "Original")
        self.assertEqual(alteracao.autor, autor)
        self.assertEqual(mensagem.texto, "" if mensagem.removida_em else "Editada")
