from rest_framework.test import APIClient, APITestCase

from chats.models import Conversa, MensagemConversa
from usuarios.models import Equipe, Usuario, VinculoEquipe


class ConversasApiTest(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.equipe = Equipe.objects.create(nome="Equipe Chat")
        cls.outra_equipe = Equipe.objects.create(nome="Outra Equipe Chat")
        cls.gestor = Usuario.objects.create_user(username="gestor.chat", perfil="gestor", equipe=cls.equipe)
        cls.inspetor = Usuario.objects.create_user(username="inspetor.chat", perfil="inspetor", equipe=cls.equipe)
        cls.terceiro = Usuario.objects.create_user(username="terceiro.chat", perfil="inspetor", equipe=cls.equipe)
        cls.externoinspetor = Usuario.objects.create_user(username="externo.chat", perfil="inspetor", equipe=cls.outra_equipe)
        cls.inativo = Usuario.objects.create_user(username="inativo.chat", perfil="inspetor", equipe=cls.equipe, is_active=False)

    def criar(self):
        self.client.force_authenticate(self.gestor)
        return self.client.post("/api/conversas/", {
            "titulo": "Visita técnica", "participante_ids": [self.inspetor.id],
        }, format="json")

    def test_cria_conversa_e_troca_mensagens_somente_entre_participantes(self):
        response = self.criar()
        self.assertEqual(response.status_code, 201)
        conversa_id = response.data["id"]
        self.assertEqual({item["id"] for item in response.data["participantes"]}, {self.gestor.id, self.inspetor.id})
        self.client.force_authenticate(self.inspetor)
        sent = self.client.post(f"/api/conversas/{conversa_id}/mensagens/", {"texto": "Relatório pronto"}, format="json")
        self.assertEqual(sent.status_code, 201)
        self.assertEqual(sent.data["autor_id"], self.inspetor.id)
        listed = self.client.get("/api/conversas/")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.data["resultados"][0]["ultima_mensagem"], "Relatório pronto")
        self.assertNotIn("mensagens", listed.data["resultados"][0])
        self.assertEqual(MensagemConversa.objects.count(), 1)

    def test_terceiro_e_outra_equipe_nao_leem_nem_enviam(self):
        conversa_id = self.criar().data["id"]
        for user in (self.terceiro, self.externoinspetor):
            with self.subTest(user=user.username):
                self.client.force_authenticate(user)
                self.assertEqual(self.client.get("/api/conversas/").data["resultados"], [])
                self.assertEqual(self.client.get(f"/api/conversas/{conversa_id}/").status_code, 404)
                self.assertEqual(self.client.post(f"/api/conversas/{conversa_id}/mensagens/", {"texto": "Tentativa"}, format="json").status_code, 404)
        self.assertEqual(MensagemConversa.objects.count(), 0)

    def test_inspetor_lista_conversas_e_atualiza_resumo_sem_mudar_paginacao(self):
        anterior = self.criar().data["id"]
        recente = self.criar().data["id"]
        self.client.force_authenticate(self.inspetor)
        lista = self.client.get("/api/conversas/").data["resultados"]
        self.assertEqual([item["id"] for item in lista], [recente, anterior])

        url = f"/api/conversas/{anterior}/mensagens/"
        self.client.force_authenticate(self.gestor)
        recebida = self.client.post(url, {"texto": "Vistoria agendada"}, format="json")
        self.assertEqual(recebida.status_code, 201)
        self.client.force_authenticate(self.inspetor)
        lista = self.client.get("/api/conversas/").data["resultados"]
        # CHAT-04 mantém criação/id estáveis entre páginas, mesmo após novos envios.
        self.assertEqual([item["id"] for item in lista], [recente, anterior])
        self.assertEqual(lista[1]["ultima_mensagem"], "Vistoria agendada")
        self.assertEqual(self.client.get(f"/api/conversas/{anterior}/").data["mensagens"][0]["autor_id"], self.gestor.id)

        enviada = self.client.post(f"/api/conversas/{recente}/mensagens/", {"texto": "Confirmado"}, format="json")
        self.assertEqual(enviada.status_code, 201)
        lista = self.client.get("/api/conversas/").data["resultados"]
        self.assertEqual([item["id"] for item in lista], [recente, anterior])
        self.assertEqual(lista[0]["ultima_mensagem"], "Confirmado")
        self.assertEqual(self.client.get(f"/api/conversas/{recente}/").data["mensagens"][0]["autor_id"], self.inspetor.id)

    def test_participante_transferido_nao_acessa_conversa_da_equipe_anterior(self):
        conversa_id = self.criar().data["id"]
        Usuario.objects.filter(pk=self.inspetor.id).update(equipe=self.outra_equipe)
        self.inspetor.refresh_from_db()
        self.client.force_authenticate(self.inspetor)
        self.assertEqual(self.client.get("/api/conversas/").data["resultados"], [])
        self.assertEqual(self.client.get(f"/api/conversas/{conversa_id}/").status_code, 404)

    def test_rejeita_participantes_externos_inativos_e_mensagem_vazia(self):
        self.client.force_authenticate(self.gestor)
        for user_id in (self.externoinspetor.id, self.inativo.id):
            response = self.client.post("/api/conversas/", {"titulo": "Teste", "participante_ids": [user_id]}, format="json")
            self.assertEqual(response.status_code, 400)
        self.assertEqual(Conversa.objects.count(), 0)
        conversa_id = self.criar().data["id"]
        self.assertEqual(self.client.post(f"/api/conversas/{conversa_id}/mensagens/", {"texto": "   "}, format="json").status_code, 400)
        self.assertEqual(MensagemConversa.objects.count(), 0)

    def test_vinculo_revogado_bloqueia_acesso_mesmo_com_equipe_primaria(self):
        conversa_id = self.criar().data["id"]
        VinculoEquipe.objects.create(usuario=self.inspetor, equipe=self.equipe, papel="inspetor", ativo=False)
        self.client.force_authenticate(self.inspetor)
        self.assertEqual(self.client.get("/api/conversas/").status_code, 403)
        self.assertEqual(self.client.post(f"/api/conversas/{conversa_id}/mensagens/", {"texto": "Tentativa"}, format="json").status_code, 403)

    def test_exige_autenticacao(self):
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get("/api/conversas/").status_code, 401)

    def test_citacao_paginada_e_reenvio_preservam_a_referencia(self):
        conversa_id = self.criar().data["id"]
        url = f"/api/conversas/{conversa_id}/mensagens/"
        original = self.client.post(url, {"texto": "Original"}, format="json").data
        outra = self.client.post(url, {"texto": "Outra mensagem"}, format="json").data
        self.assertIsNone(original["resposta_a"])
        self.client.force_authenticate(self.inspetor)
        payload = {"texto": "Resposta", "resposta_a_id": original["id"], "client_id": "4bdfb97c-4bb9-4430-8072-57cb458ae9a6"}
        criado = self.client.post(url, payload, format="json")
        self.assertEqual(criado.status_code, 201)
        self.assertEqual(criado.data["resposta_a"], {"id": original["id"], "autor_nome": self.gestor.nome, "trecho": "Original"})
        self.assertEqual(self.client.get(url, {"limite": 1}).data["resultados"], [criado.data])
        self.assertEqual(self.client.get(url, {"ancora": original["id"]}).data["resultados"], [original])
        reenvio = self.client.post(url, payload, format="json")
        self.assertEqual((reenvio.status_code, reenvio.data), (200, criado.data))
        self.assertEqual(self.client.post(url, {**payload, "resposta_a_id": outra["id"]}, format="json").status_code, 409)
        self.assertEqual(MensagemConversa.objects.filter(conversa_id=conversa_id).count(), 3)

    def test_citacao_e_ancora_rejeitam_mensagem_de_outra_conversa(self):
        alvo = self.criar().data["id"]
        separada = self.criar().data["id"]
        mensagem = self.client.post(f"/api/conversas/{separada}/mensagens/", {"texto": "Fora da conversa"}, format="json").data
        url = f"/api/conversas/{alvo}/mensagens/"
        for id_invalido in (mensagem["id"], mensagem["id"] + 1):
            with self.subTest(id_invalido=id_invalido):
                resposta = self.client.post(url, {"texto": "Resposta", "resposta_a_id": id_invalido}, format="json")
                self.assertEqual(resposta.status_code, 400)
                self.assertNotIn("Fora da conversa", str(resposta.data))
                self.assertEqual(self.client.get(url, {"ancora": id_invalido}).status_code, 404)
        self.client.force_authenticate(self.terceiro)
        self.assertEqual(self.client.get(f"/api/conversas/{separada}/", {"ancora": mensagem["id"]}).status_code, 404)

    def test_reenvio_apos_resposta_perdida_nao_duplica_mensagem(self):
        conversa_id = self.criar().data["id"]
        url = f"/api/conversas/{conversa_id}/mensagens/"
        payload = {"texto": "Uma única mensagem", "client_id": "ccdb3e91-7967-47ce-8758-c0fd308731b6"}
        primeiro = self.client.post(url, payload, format="json")
        segundo = self.client.post(url, payload, format="json")
        self.assertEqual(primeiro.status_code, 201)
        self.assertEqual(segundo.status_code, 200)
        self.assertEqual(primeiro.data, segundo.data)
        self.assertEqual(MensagemConversa.objects.count(), 1)
        conflito = self.client.post(url, {**payload, "texto": "Outro conteúdo"}, format="json")
        self.assertEqual(conflito.status_code, 409)
        self.assertEqual(MensagemConversa.objects.count(), 1)
        self.client.force_authenticate(self.inspetor)
        self.assertEqual(self.client.post(url, payload, format="json").status_code, 201)
        self.client.force_authenticate(self.terceiro)
        self.assertEqual(self.client.post(url, payload, format="json").status_code, 404)
        self.assertEqual(MensagemConversa.objects.count(), 2)

    def test_client_id_invalido_e_envios_distintos_com_mesmo_texto(self):
        conversa_id = self.criar().data["id"]
        url = f"/api/conversas/{conversa_id}/mensagens/"
        self.assertEqual(self.client.post(url, {"texto": "Oi", "client_id": "inválido"}, format="json").status_code, 400)
        for key in ("ccdb3e91-7967-47ce-8758-c0fd308731b6", "ccdb3e91-7967-47ce-8758-c0fd308731b7"):
            self.assertEqual(self.client.post(url, {"texto": "Oi", "client_id": key}, format="json").status_code, 201)
        self.assertEqual(MensagemConversa.objects.count(), 2)


class ConversasSessaoTest(APITestCase):
    @classmethod
    def setUpTestData(cls):
        equipe = Equipe.objects.create(nome="Equipe sessões chat")
        cls.senha = "senha-ficticia-teste-chat"
        cls.a = Usuario.objects.create_user(username="sessao.a", password=cls.senha, perfil="inspetor", equipe=equipe)
        cls.b = Usuario.objects.create_user(username="sessao.b", password=cls.senha, perfil="inspetor", equipe=equipe)

    def entrar(self, usuario):
        client = APIClient(enforce_csrf_checks=True)
        token = client.get("/api/auth/csrf/").data["csrfToken"]
        response = client.post("/api/auth/login/", {"username": usuario.username, "password": self.senha}, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 200)
        # Login rotaciona o token; obter o novo antes de escrever.
        token = client.get("/api/auth/csrf/").data["csrfToken"]
        return client, token

    def test_sessoes_independentes_csrf_e_historico_apos_novo_login(self):
        a, token_a = self.entrar(self.a)
        b, token_b = self.entrar(self.b)
        dados = {"titulo": "Conversa persistida", "participante_ids": [self.b.id]}
        self.assertEqual(a.post("/api/conversas/", dados, format="json").status_code, 403)
        criada = a.post("/api/conversas/", dados, format="json", HTTP_X_CSRFTOKEN=token_a)
        self.assertEqual(criada.status_code, 201)
        url = f"/api/conversas/{criada.data['id']}/"
        for client, token, texto in ((a, token_a, "Olá de A"), (b, token_b, "Resposta de B")):
            self.assertEqual(client.post(f"{url}mensagens/", {"texto": "Sem CSRF"}, format="json").status_code, 403)
            sent = client.post(f"{url}mensagens/", {"texto": texto}, format="json", HTTP_X_CSRFTOKEN=token)
            self.assertEqual(sent.status_code, 201)
        for client, token, usuario in ((a, token_a, self.a), (b, token_b, self.b)):
            self.assertEqual(client.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=token).status_code, 204)
            self.assertEqual(client.get(url).status_code, 401)
            novo_client, _ = self.entrar(usuario)
            response = novo_client.get(url)
            self.assertEqual(response.status_code, 200)
            self.assertEqual([m["texto"] for m in response.data["mensagens"]], ["Olá de A", "Resposta de B"])
            self.assertEqual([m["autor_id"] for m in response.data["mensagens"]], [self.a.id, self.b.id])
        self.assertEqual(MensagemConversa.objects.count(), 2)
