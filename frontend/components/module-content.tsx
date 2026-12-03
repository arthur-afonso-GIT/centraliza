'use client';
import { useEffect, useRef } from 'react';
import Link from './navigation-link';
import { ArrowRight } from 'lucide-react';
import { modules } from '../lib/navigation';
import type { User } from '../lib/auth';
import DemandasList from './demandas-list';
import AgendaCalendar from './agenda-calendar';
import AvisosFeed from './avisos-feed';
import EquipeManagement from './equipe-management';
import HomeDashboard from './home-dashboard';
import ConversasWorkspace from './conversas-workspace';

export default function ModuleContent({
  page,
  user,
}: {
  page: string;
  user: User;
}) {
  const active = modules.find((item) => item.id === page) ?? modules[0];
  const Icon = active.icon;
  const contentRef = useRef<HTMLElement>(null);
  useEffect(() => {
    contentRef.current?.focus({ preventScroll: true });
  }, [page]);
  return (
    <main
      ref={contentRef}
      id="conteudo"
      tabIndex={-1}
      className={page === 'chats' ? 'content chat-page' : 'content'}
      aria-labelledby="titulo-pagina"
    >
      <div className="page-heading">
        <div>
          {page !== 'chats' && <span className="eyebrow">
            {page === 'home' ? 'SEU ESPAÇO DE TRABALHO' : 'CENTRALIZA · VISAT'}
          </span>}
          <h1 id="titulo-pagina">
            {page === 'home'
              ? `Olá, ${user.perfil === 'gestor' ? 'Gestor' : 'Inspetor'}.`
              : active.title}
          </h1>
          {page !== 'chats' && <p>
            {page === 'home'
              ? user.perfil === 'gestor' ? 'Acompanhe prazos, distribuição e entregas da equipe.' : 'Veja seus prazos, aceites e entregas em um só lugar.'
              : active.description}
          </p>}
        </div>
      </div>
      {page === 'demandas' ? <DemandasList user={user} /> : page === 'agenda' ? <AgendaCalendar user={user} /> : page === 'avisos' ? <AvisosFeed user={user} /> : page === 'equipe' ? <EquipeManagement /> : page === 'home' ? <HomeDashboard user={user} /> : page === 'chats' ? <ConversasWorkspace user={user} /> : (
        <section className="empty-state">
          <span className="empty-icon">
            <Icon size={36} strokeWidth={1.5} />
          </span>
          <span className="badge">Em desenvolvimento</span>
          <h2>
            {page === 'demandas'
              ? 'As demandas terão seu espaço aqui'
              : page === 'agenda'
                ? 'Seus próximos compromissos, aqui'
                : page === 'avisos'
                  ? 'Um espaço para os avisos da equipe'
                  : 'As conversas começam aqui'}
          </h2>
          <p>
            {page === 'demandas'
              ? user.perfil === 'gestor'
                ? 'Em breve, você poderá criar, atribuir e avaliar as demandas da equipe.'
                : 'Em breve, você poderá acompanhar e atualizar as demandas atribuídas a você.'
              : page === 'agenda'
                ? 'Em breve, reuniões e atividades poderão ser consultadas nesta página.'
                : page === 'avisos'
                  ? 'Em breve, os comunicados da VISAT estarão disponíveis nesta página.'
                  : 'Em breve, você poderá trocar mensagens com a equipe.'}
          </p>
          <Link className="secondary" href="/">
            Voltar para a Home <ArrowRight size={17} />
          </Link>
        </section>
      )}
      <footer className="content-footer">
        <span>Centraliza · VISAT</span>
      </footer>
    </main>
  );
}
