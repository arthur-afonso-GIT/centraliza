from django.http import JsonResponse
from django.urls import path

from demandas.views import DemandaAnexoDownloadView, DemandaAnexoListView, DemandaAnexoView, DemandaComentarioView, DemandaDetailView, DemandaListView, DemandaSeiDuplicidadeView, DemandaStatusView, ImportacaoSeiConfirmarView, ImportacaoSeiDetailView, ImportacaoSeiListView, SolicitacoesParticipacaoView, DemandaSolicitarParticipacaoView, SolicitacaoParticipacaoDecisaoView
from demandas.dashboard import ResumoHomeView
from demandas.views import DemandaPrioridadeView, DemandaPrazoView, DemandaAndamentoView, ConsultasAnterioresView
from agenda.views import CompromissoDetailView, CompromissoListView, ParticipantesReuniaoView
from avisos.views import AvisoDetailView, AvisoListView, AvisoLeituraView
from avisos.rascunhos import RascunhoAvisoDetailView, RascunhoAvisoListView
from chats.views import ConversaAnexoView, ConversaListView, ConversaDetailView, ConversaLeituraView, MensagemDetailView, MensagemListView, MembrosChatView, NotificacoesChatView
from usuarios.views import CsrfView, EquipeDetailAdminView, EquipeDetailView, EquipesAcessiveisView, InspetorListView, LoginView, LogoutView, MeView, MembroEquipeDetailView, MembroEquipeListView, SelecionarEquipeView, VinculosEquipeView

urlpatterns = [
    path("api/compromissos/participantes/", ParticipantesReuniaoView.as_view(), name="compromissos-participantes"),
    path("api/conversas/membros/", MembrosChatView.as_view(), name="conversas-membros"),
    path("api/notificacoes/chat/", NotificacoesChatView.as_view(), name="notificacoes-chat"),
    path("api/conversas/", ConversaListView.as_view(), name="conversas-list"),
    path("api/conversas/<int:pk>/", ConversaDetailView.as_view(), name="conversas-detail"),
    path("api/conversas/<int:pk>/leitura/", ConversaLeituraView.as_view(), name="conversas-leitura"),
    path("api/conversas/<int:pk>/mensagens/", MensagemListView.as_view(), name="conversas-mensagens"),
    path("api/conversas/<int:pk>/mensagens/<int:mensagem_id>/", MensagemDetailView.as_view(), name="conversas-mensagem"),
    path("api/conversas/<int:pk>/anexos/<int:anexo_id>/", ConversaAnexoView.as_view(), name="conversas-anexo"),
    path("api/demandas/consultas-anteriores/", ConsultasAnterioresView.as_view(), name="demandas-consultas-anteriores"),
    path("api/demandas/<int:pk>/prioridade/", DemandaPrioridadeView.as_view(), name="demandas-prioridade"),
    path("api/health/", lambda request: JsonResponse({"status": "ok"}), name="health"),
    path("api/auth/csrf/", CsrfView.as_view(), name="auth-csrf"),
    path("api/auth/login/", LoginView.as_view(), name="auth-login"),
    path("api/auth/me/", MeView.as_view(), name="auth-me"),
    path("api/auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("api/usuarios/inspetores/", InspetorListView.as_view(), name="usuarios-inspetores"),
    path("api/usuarios/equipes/", VinculosEquipeView.as_view(), name="usuarios-equipes"),
    path("api/equipes/", EquipesAcessiveisView.as_view(), name="equipes-acessiveis"),
    path("api/equipes/<int:pk>/", EquipeDetailAdminView.as_view(), name="equipe-admin-detail"),
    path("api/usuarios/equipes/ativa/", SelecionarEquipeView.as_view(), name="usuarios-equipe-ativa"),
    path("api/equipe/", EquipeDetailView.as_view(), name="equipe-detail"),
    path("api/equipe/usuarios/", MembroEquipeListView.as_view(), name="equipe-usuarios-list"),
    path("api/equipe/usuarios/<int:pk>/", MembroEquipeDetailView.as_view(), name="equipe-usuarios-detail"),
    path("api/home/resumo/", ResumoHomeView.as_view(), name="home-resumo"),
    path("api/demandas/", DemandaListView.as_view(), name="demandas-list"),
    path("api/demandas/verificar-sei/", DemandaSeiDuplicidadeView.as_view(), name="demandas-verificar-sei"),
    path("api/demandas/solicitacoes/", SolicitacoesParticipacaoView.as_view(), name="demandas-solicitacoes"),
    path("api/demandas/solicitacoes/<int:pk>/decisao/", SolicitacaoParticipacaoDecisaoView.as_view(), name="demandas-solicitacao-decisao"),
    path("api/demandas/<int:pk>/solicitacoes/", DemandaSolicitarParticipacaoView.as_view(), name="demandas-solicitar-participacao"),
    path("api/importacoes/sei/", ImportacaoSeiListView.as_view(), name="importacoes-sei-list"),
    path("api/importacoes/sei/<int:pk>/", ImportacaoSeiDetailView.as_view(), name="importacoes-sei-detail"),
    path("api/importacoes/sei/<int:pk>/confirmar/", ImportacaoSeiConfirmarView.as_view(), name="importacoes-sei-confirmar"),
    path("api/demandas/<int:pk>/", DemandaDetailView.as_view(), name="demandas-detail"),
    path("api/demandas/<int:pk>/prazo/", DemandaPrazoView.as_view(), name="demandas-prazo"),
    path("api/demandas/<int:pk>/status/", DemandaStatusView.as_view(), name="demandas-status"),
    path("api/demandas/<int:pk>/historico/", DemandaComentarioView.as_view(), name="demandas-historico"),
    path("api/demandas/<int:pk>/andamentos/", DemandaAndamentoView.as_view(), name="demandas-andamentos"),
    path("api/demandas/<int:pk>/anexos/", DemandaAnexoListView.as_view(), name="demandas-anexos"),
    path("api/demandas/<int:pk>/anexos/<int:anexo_id>/", DemandaAnexoView.as_view(), name="demandas-anexo"),
    path("api/demandas/<int:pk>/anexos/<int:anexo_id>/download/", DemandaAnexoDownloadView.as_view(), name="demandas-anexo-download"),
    path("api/compromissos/", CompromissoListView.as_view(), name="compromissos-list"),
    path("api/compromissos/<int:pk>/", CompromissoDetailView.as_view(), name="compromissos-detail"),
    path("api/avisos/rascunhos/", RascunhoAvisoListView.as_view(), name="avisos-rascunhos-list"),
    path("api/avisos/rascunhos/<int:pk>/", RascunhoAvisoDetailView.as_view(), name="avisos-rascunhos-detail"),
    path("api/avisos/", AvisoListView.as_view(), name="avisos-list"),
    path("api/avisos/<int:pk>/leitura/", AvisoLeituraView.as_view(), name="avisos-leitura"),
    path("api/avisos/<int:pk>/", AvisoDetailView.as_view(), name="avisos-detail"),
]
