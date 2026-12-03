from datetime import timedelta
from io import StringIO
from tempfile import TemporaryDirectory
from uuid import uuid4

from django.core.management import call_command
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from chats.models import AnexoConversa, Conversa, MensagemConversa
from usuarios.models import Equipe, Usuario, VinculoEquipe


class AnexosChatTest(APITestCase):
    def setUp(self):
        uploads = TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(uploads.cleanup)
        settings = override_settings(MEDIA_ROOT=uploads.name)
        settings.enable()
        self.addCleanup(settings.disable)
        equipe = Equipe.objects.create(nome="Equipe")
        self.autor = Usuario.objects.create_user(username="autor", perfil="inspetor", equipe=equipe)
        self.membro = Usuario.objects.create_user(username="membro", perfil="gestor", equipe=equipe)
        self.terceiro = Usuario.objects.create_user(username="terceiro", perfil="gestor", equipe=equipe)
        self.conversa = Conversa.objects.create(titulo="Documentos", equipe=equipe, criador=self.autor)
        self.conversa.participantes.set([self.autor, self.membro])
        self.url = f"/api/conversas/{self.conversa.pk}/"
        self.client.force_authenticate(self.autor)

    def enviar(self, conteudo=b"%PDF-1.4\nrelatorio", **dados):
        arquivo = SimpleUploadedFile("relatorio.pdf", conteudo, content_type="application/pdf")
        return self.client.post(self.url + "mensagens/", {"arquivo": arquivo, **dados}, format="multipart")

    def test_envio_download_e_revogacao_de_acesso(self):
        resposta = self.enviar()
        self.assertEqual(resposta.status_code, 201)
        self.assertEqual(resposta.data["texto"], "")
        url = resposta.data["anexo"]["download_url"]

        self.client.force_authenticate(self.terceiro)
        self.assertEqual(self.enviar().status_code, 404)
        self.assertEqual(self.client.get(url).status_code, 404)

        self.client.force_authenticate(self.membro)
        historico = self.client.get(self.url)
        self.assertEqual(historico.data["mensagens"][0]["anexo"], resposta.data["anexo"])
        download = self.client.get(url)
        self.assertEqual(download.status_code, 200)
        self.assertEqual(download["Cache-Control"], "private, no-store")
        self.assertEqual(download["X-Content-Type-Options"], "nosniff")
        self.assertEqual(b"".join(download.streaming_content), b"%PDF-1.4\nrelatorio")
        self.assertEqual(self.client.delete(url).status_code, 403)

        vinculo = VinculoEquipe.objects.create(
            usuario=self.membro, equipe=self.conversa.equipe, papel="gestor", ativo=False,
        )
        self.assertIn(self.client.get(url).status_code, (403, 404))
        vinculo.ativo = True
        vinculo.save(update_fields=["ativo"])
        self.conversa.participantes.remove(self.membro)
        self.assertEqual(self.client.get(url).status_code, 404)

    def test_rejeita_invalido_e_reenvio_nao_duplica_anexo(self):
        self.assertEqual(self.enviar(b"formato incorreto").status_code, 400)
        self.assertEqual(self.enviar(b"%PDF-" + bytes(10 * 1024 * 1024)).status_code, 400)
        self.assertFalse(MensagemConversa.objects.exists())
        client_id = str(uuid4())
        primeiro = self.enviar(texto="Segue relatório", client_id=client_id)
        self.assertEqual(primeiro.status_code, 201)
        repetido = self.enviar(texto="Segue relatório", client_id=client_id)
        self.assertEqual(repetido.status_code, 200)
        self.assertEqual(repetido.data, primeiro.data)
        self.assertEqual(self.enviar(b"%PDF-1.4 outro", texto="Segue relatório", client_id=client_id).status_code, 409)
        self.assertEqual(AnexoConversa.objects.count(), 1)

    def test_reenvio_multipart_preserva_anexo_e_citacao(self):
        original = self.enviar().data
        outra = self.client.post(self.url + "mensagens/", {"texto": "Outra"}, format="json").data
        dados = {"texto": "Segue a resposta", "resposta_a_id": original["id"], "client_id": str(uuid4())}
        resposta = self.enviar(**dados)
        self.assertEqual(resposta.status_code, 201)
        self.assertEqual(resposta.data["resposta_a"], {"id": original["id"], "autor_nome": self.autor.nome, "trecho": "Anexo"})
        self.assertIsNotNone(resposta.data["anexo"])
        repetida = self.enviar(**dados)
        self.assertEqual((repetida.status_code, repetida.data), (200, resposta.data))
        self.assertEqual(self.enviar(**{**dados, "resposta_a_id": outra["id"]}).status_code, 409)
        self.assertEqual(MensagemConversa.objects.count(), 3)
        self.assertEqual(AnexoConversa.objects.count(), 2)

    def test_remocao_e_expurgo_conservam_auditoria(self):
        resposta = self.enviar(texto="Segue relatório")
        url = resposta.data["anexo"]["download_url"]
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(self.client.get(url).status_code, 404)

        anexo = AnexoConversa.objects.get()
        storage, caminho = anexo.arquivo.storage, anexo.arquivo.name
        self.assertEqual(anexo.removido_por, self.autor)
        chamada = StringIO()
        call_command("expurgar_anexos_chat", stdout=chamada)
        self.assertTrue(storage.exists(caminho))

        AnexoConversa.objects.filter(pk=anexo.pk).update(removido_em=timezone.now() - timedelta(days=31))
        call_command("expurgar_anexos_chat", stdout=chamada)
        call_command("expurgar_anexos_chat", stdout=chamada)
        self.assertFalse(storage.exists(caminho))
        anexo.refresh_from_db()
        self.assertIsNotNone(anexo.expurgado_em)
        self.assertEqual(anexo.removido_por, self.autor)
        self.assertEqual(anexo.mensagem.autor, self.autor)
        self.assertEqual(anexo.nome_original, "relatorio.pdf")
        mensagem = self.client.get(self.url).data["mensagens"][0]
        self.assertEqual(mensagem["texto"], "Segue relatório")
        self.assertEqual(mensagem["anexo"], {"id": anexo.pk, "removido": True})
