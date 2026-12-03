import json
from uuid import uuid4

from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from chats.models import Conversa, MencaoMensagem, MensagemConversa
from usuarios.models import Equipe, Usuario, VinculoEquipe


class MencoesChatTest(APITestCase):
    @classmethod
    def setUpTestData(cls):
        equipe = Equipe.objects.create(nome="Equipe Chat")
        cls.autor = Usuario.objects.create_user(username="ana", first_name="Ana", equipe=equipe)
        cls.bia = Usuario.objects.create_user(username="bia.um", first_name="Bia", equipe=equipe)
        cls.homonima = Usuario.objects.create_user(username="bia.dois", first_name="Bia", equipe=equipe)
        cls.fora = Usuario.objects.create_user(username="fora", first_name="Fora", equipe=equipe)
        cls.inativo = Usuario.objects.create_user(username="inativo", first_name="Inativo", equipe=equipe)
        VinculoEquipe.objects.create(usuario=cls.inativo, equipe=equipe, papel="inspetor", ativo=False)
        cls.conversa = Conversa.objects.create(titulo="Inspeção", equipe=equipe, criador=cls.autor)
        cls.conversa.participantes.set([cls.autor, cls.bia, cls.homonima, cls.inativo])
        cls.url = f"/api/conversas/{cls.conversa.id}/"

    def setUp(self):
        self.client.force_authenticate(self.autor)

    def avisos(self, usuario):
        self.client.force_authenticate(usuario)
        return self.client.get("/api/notificacoes/chat/").data

    def test_elegiveis_diferenciam_homonimos_e_rejeitam_alvos_invalidos(self):
        detalhe = self.client.get(self.url).data
        opcoes = detalhe["mencionaveis"]
        self.assertEqual({(p["id"], p["nome"], p["identificador"]) for p in opcoes}, {
            (self.bia.id, "Bia", "bia.um"), (self.homonima.id, "Bia", "bia.dois"),
        })
        for usuario in (self.autor, self.fora, self.inativo):
            resposta = self.client.post(self.url + "mensagens/", {
                "texto": "@" + usuario.nome,
                "mencoes": [{"usuario_id": usuario.id, "inicio": 0, "fim": len(usuario.nome) + 1}],
            }, format="json")
            self.assertEqual(resposta.status_code, 400)
        for inicio, fim in ((1, 4), (0, 5)):
            resposta = self.client.post(self.url + "mensagens/", {
                "texto": "@Bia", "mencoes": [{"usuario_id": self.bia.id, "inicio": inicio, "fim": fim}],
            }, format="json")
            self.assertEqual(resposta.status_code, 400)
        self.assertFalse(MensagemConversa.objects.exists())

    def test_avisos_agrupam_mencoes_repetidas_e_nao_expoem_texto(self):
        campos = {
            "texto": "📎 @Bia e @Bia",
            "client_id": str(uuid4()),
            "mencoes": [
                {"usuario_id": self.bia.id, "inicio": 2, "fim": 6},
                {"usuario_id": self.bia.id, "inicio": 9, "fim": 13},
            ],
        }
        criada = self.client.post(self.url + "mensagens/", campos, format="json")
        self.assertEqual(criada.status_code, 201)
        self.assertEqual(criada.data["mencoes"], campos["mencoes"])
        reenvio = self.client.post(self.url + "mensagens/", campos, format="json")
        self.assertEqual(reenvio.status_code, 200)
        self.assertEqual(reenvio.data, criada.data)
        self.assertEqual(MencaoMensagem.objects.count(), 2)

        comum = self.client.post(self.url + "mensagens/", {"texto": "O @Bia aqui é só texto"}, format="json")
        self.assertEqual(comum.status_code, 201)
        self.assertEqual(comum.data["mencoes"], [])
        aviso = self.avisos(self.bia)
        self.assertEqual(aviso["total"], 2)
        self.assertEqual(len(aviso["conversas"]), 1)
        conversa = aviso["conversas"][0]
        self.assertEqual(conversa["mencao"]["id"], criada.data["id"])
        self.assertEqual(conversa["ultima_mensagem"]["id"], comum.data["id"])
        self.assertNotIn(campos["texto"], str(aviso))
        self.assertNotIn("mencao", self.avisos(self.homonima)["conversas"][0])
        self.assertEqual(self.avisos(self.autor)["total"], 0)
        self.avisos(self.bia)
        self.client.post(self.url + "leitura/", {"mensagem_id": criada.data["id"]}, format="json")
        self.assertNotIn("mencao", self.avisos(self.bia)["conversas"][0])
        self.conversa.participantes.remove(self.bia)
        self.assertEqual(self.avisos(self.bia), {"total": 0, "conversas": []})

    def test_mencao_em_multipart_e_atualizacao_de_posicao(self):
        arquivo = SimpleUploadedFile("relatorio.pdf", b"%PDF-1.4\nrelatorio", content_type="application/pdf")
        campos = [{"usuario_id": self.bia.id, "inicio": 0, "fim": 4}]
        with self.settings(STORAGES={"default": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}):
            criada = self.client.post(self.url + "mensagens/", {
                "texto": "@Bia", "mencoes": json.dumps(campos), "arquivo": arquivo,
            }, format="multipart")
        self.assertEqual(criada.status_code, 201)
        self.assertEqual(criada.data["mencoes"], campos)
        url = self.url + f"mensagens/{criada.data['id']}/"
        edicao = self.client.patch(url, {"texto": "Olá @Bia", "versao": 0}, format="json")
        self.assertEqual(edicao.status_code, 200)
        self.assertEqual(edicao.data["mencoes"], [{"usuario_id": self.bia.id, "inicio": 4, "fim": 8}])
        edicao = self.client.patch(url, {"texto": "Olá Bia", "versao": 1}, format="json")
        self.assertEqual(edicao.status_code, 200)
        self.assertEqual(edicao.data["mencoes"], [])
        self.assertNotIn("mencao", self.avisos(self.bia)["conversas"][0])
