'use client';
import { useEffect, useState, type SyntheticEvent } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Save } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { prazoParaInput } from '../lib/prazos';
import { ApiError } from '../lib/auth';
import { listarInspetores, salvarDemanda, solicitarParticipacao, verificarNumeroSei, type DadosDemanda, type DemandaDetalhe, type Inspetor, type PossivelDuplicidadeSei } from '../lib/demandas';
import { listarEquipes, type Equipe } from '../lib/equipe';
import TrechoMensagemForm, { incluirTrechoMensagem, type OrigemFormularioChat } from './trecho-mensagem-form';

const vazio: DadosDemanda = { titulo: '', sei_numero: '', descricao: '', origem: '', prioridade: 'media', prazo: '', critica: false, responsavel_id: null, equipes_ids: [] };

export default function DemandaForm({ initial, onSaved, origemChat }: {
  initial?: DemandaDetalhe;
  onSaved: (item: DemandaDetalhe) => void;
  origemChat?: OrigemFormularioChat;
}) {
  const [open, setOpen] = useState(Boolean(origemChat));
  const [incluirTrecho, setIncluirTrecho] = useState(false);
  const [dados, setDados] = useState<DadosDemanda>(vazio);
  const [inspetores, setInspetores] = useState<Inspetor[]>([]);
  const [equipes, setEquipes] = useState<Array<Pick<Equipe, 'id' | 'nome' | 'pode_administrar'>>>([]);
  const [loadingPeople, setLoadingPeople] = useState(Boolean(origemChat));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [duplicados, setDuplicados] = useState<PossivelDuplicidadeSei[]>([]);
  const [checkingSei, setCheckingSei] = useState(false);
  const [requestedId, setRequestedId] = useState<number | null>(null);
  function changeOpen(next: boolean) {
    if (busy) return;
    setOpen(next);
    if (next) {
      setDados(initial ? { titulo: initial.titulo, sei_numero: initial.sei_numero, descricao: initial.descricao, origem: initial.origem, prioridade: initial.prioridade, prazo: prazoParaInput(initial.prazo), critica: initial.critica, responsavel_id: initial.responsavel?.id ?? null, equipes_ids: initial.equipes_ids ?? [] } : vazio);
      setError(''); setDuplicados([]); setRequestedId(null); setLoadingPeople(true);
    }
  }
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    Promise.all([listarInspetores(controller.signal), listarEquipes(controller.signal)]).then(([people, teams]) => {
      if (controller.signal.aborted) return;
      setInspetores(people);
      setEquipes(teams.filter(team => team.pode_administrar));
    }).catch(() => {
      if (!controller.signal.aborted) setError('Não foi possível carregar inspetores e equipes.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingPeople(false);
    });
    return () => controller.abort();
  }, [open, initial]);
  const field = (key: keyof DadosDemanda, value: string | boolean | number | number[] | null) => setDados(current => ({ ...current, [key]: value } as DadosDemanda));
  const toggleEquipe = (id: number) => field('equipes_ids', dados.equipes_ids.includes(id) ? dados.equipes_ids.filter(item => item !== id) : [...dados.equipes_ids, id]);
  async function checkSei() {
    const numero = dados.sei_numero.trim();
    if (!numero) { setDuplicados([]); return; }
    setCheckingSei(true);
    try {
      const resultado = await verificarNumeroSei(numero);
      setDuplicados(resultado.resultados.filter(item => item.id !== initial?.id));
    } catch { setDuplicados([]); }
    finally { setCheckingSei(false); }
  }
  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || loadingPeople || checkingSei) return;
    if (duplicados.length) { setError('Este processo SEI já tem uma demanda. Abra a demanda existente.'); return; }
    setBusy(true); setError('');
    const payload = {
      ...dados,
      prazo: initial && dados.prazo === prazoParaInput(initial.prazo) ? initial.prazo : dados.prazo,
      descricao: incluirTrechoMensagem(dados.descricao, incluirTrecho ? origemChat?.trecho : undefined),
    };
    try { const saved = await salvarDemanda(payload, initial?.id, initial?.atualizada_em, initial?.prazo); onSaved(saved); setOpen(false); }
    catch (reason) { setError(reason instanceof ApiError ? reason.message : 'Não foi possível salvar a demanda.'); }
    finally { setBusy(false); }
  }
  async function requestParticipation(id: number) {
    setBusy(true); setError('');
    try { await solicitarParticipacao(id); setRequestedId(id); window.dispatchEvent(new Event('centraliza:participacao-solicitada')); }
    catch (reason) { setError(reason instanceof ApiError ? reason.message : 'Não foi possível solicitar participação.'); }
    finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={changeOpen} onOpenChangeComplete={next => { if (!next) origemChat?.onClose(); }}>
    {!origemChat && <DialogTrigger className={initial ? 'secondary' : 'primary'}>{initial ? <Save size={17} /> : <Plus size={17} />}{initial ? 'Editar demanda' : 'Nova demanda'}</DialogTrigger>}
    <DialogContent className="demand-dialog" finalFocus={origemChat?.retornarFoco}><DialogHeader><DialogTitle>{initial ? 'Editar demanda' : 'Nova demanda'}</DialogTitle><DialogDescription>Informe os dados de organização e atribuição da atividade.</DialogDescription></DialogHeader><form className="demand-form" onSubmit={submit}>{error && <div className="form-error" role="alert"><AlertTriangle size={17} />{error}</div>}<label>Título<input required maxLength={200} value={dados.titulo} onChange={e => field('titulo', e.target.value)} /></label><label>Número do processo SEI<input required maxLength={80} value={dados.sei_numero} onChange={e => { field('sei_numero', e.target.value); setDuplicados([]); }} onBlur={checkSei} aria-describedby="ajuda-sei" /><small id="ajuda-sei">O formato definitivo será validado com a instituição.</small></label>{checkingSei && <output className="form-note">Verificando possíveis duplicidades…</output>}{duplicados.length > 0 && <div className="form-warning" role="alert"><AlertTriangle size={17} /><div><strong>Demanda já cadastrada</strong><p>Use a demanda existente ou solicite a participação da sua equipe.</p>{duplicados.map(item => item.acessivel ? <a key={item.id} href={`/demandas/${item.id}`}>{item.sei_numero} — {item.titulo}</a> : <div key={item.id}><p>{item.sei_numero} — {item.titulo} · {item.origem || "Demandante não informado"}</p><button type="button" className="secondary" disabled={busy || requestedId === item.id} onClick={() => requestParticipation(item.id)}>{requestedId === item.id ? "Participação solicitada" : "Solicitar participação da equipe"}</button></div>)}</div></div>}<label>Descrição<textarea value={dados.descricao} onChange={e => field('descricao', e.target.value)} /></label>
      {origemChat && <TrechoMensagemForm trecho={origemChat.trecho} incluir={incluirTrecho} onChange={setIncluirTrecho} />}<div className="form-row"><label>Demandante (instituição)<input maxLength={200} value={dados.origem} onChange={e => field('origem', e.target.value)} /></label><label>Prazo (horário de Fortaleza)<input required type="datetime-local" value={dados.prazo} onChange={e => field('prazo', e.target.value)} /></label></div><div className="form-row"><label>Prioridade<select value={dados.prioridade} onChange={e => field('prioridade', e.target.value)}><option value="baixa">Baixa</option><option value="media">Média</option><option value="alta">Alta</option></select></label><label>Responsável<select disabled={loadingPeople} value={dados.responsavel_id ?? ''} onChange={e => field('responsavel_id', e.target.value ? Number(e.target.value) : null)}><option value="">Não atribuída</option>{inspetores.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}</select><small>A atribuição aguarda o aceite do inspetor. Trocar o responsável solicita um novo aceite.</small></label></div><fieldset className="participants"><legend>Equipes participantes</legend>{equipes.length ? equipes.map(item => <label key={item.id}><input type="checkbox" checked={dados.equipes_ids.includes(item.id)} onChange={() => toggleEquipe(item.id)} /> {item.nome}</label>) : <small>Você ainda não administra outras equipes.</small>}</fieldset><label className="check-field"><input type="checkbox" checked={dados.critica} onChange={e => field('critica', e.target.checked)} />Demanda crítica</label><div className="form-actions"><button type="button" className="secondary" disabled={busy} onClick={() => changeOpen(false)}>Cancelar</button><button className="primary" disabled={busy || loadingPeople || checkingSei}>{busy ? 'Salvando…' : <><CheckCircle2 size={17} /> Salvar demanda</>}</button></div></form></DialogContent></Dialog>;
}
