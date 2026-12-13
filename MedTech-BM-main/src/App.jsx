import React, { useState, useEffect } from 'react';
import { 
  Calendar, Clock, FileText, MessageSquare, Send, CheckCircle, 
  Upload, Plus, Download, User, Building2, Phone, 
  Check, ArrowLeft, Eye, EyeOff, Save,
  CalendarDays, Paperclip, Search, Trash2, Filter, Lock, ShieldCheck, RefreshCw
} from 'lucide-react';
import { neonDb } from "../neonClient.js";

function MedTechLogo({ isLarge = false, forceWhiteBg = false }) {
  return (
    <div className={`flex items-center justify-center ${forceWhiteBg ? 'bg-white px-3 py-1 rounded-lg shadow-sm' : ''}`}>
      <img 
        src="/logo.jpeg" 
        alt="MedTech BM Logo" 
        className={`${isLarge ? 'h-24 sm:h-32' : 'h-8 sm:h-10'} w-auto object-contain drop-shadow-sm transition-all duration-300`}
      />
    </div>
  );
}

function formatarCPF(valor) {
  const digits = String(valor || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

function isCpfValido(valor) {
  return String(valor || '').replace(/\D/g, '').length === 11;
}

function gerarDesafioCaptcha() {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  return { a, b, soma: a + b };
}

function formatarDataBR(dataIsoOuDate) {
  if (!dataIsoOuDate) return '';
  const str = String(dataIsoOuDate).trim();
  if (/^\d{2}\/\d{2}\/\d{4}/.test(str)) return str.slice(0, 10);

  const matchIso = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (matchIso) {
    return `${matchIso[3]}/${matchIso[2]}/${matchIso[1]}`;
  }

  const d = new Date(dataIsoOuDate);
  if (isNaN(d.getTime())) return str;

  const dia = String(d.getUTCDate()).padStart(2, '0');
  const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
  const ano = d.getUTCFullYear();
  return `${dia}/${mes}/${ano}`;
}

const ESPECIALIDADES_CONSULTA = [
  'Clínica Geral', 'Pediatria', 'Ginecologia e Obstetrícia', 'Cardiologia', 
  'Dermatologia', 'Ortopedia', 'Oftalmologia', 'Neurologia', 
  'Endocrinologia', 'Psiquiatria', 'Odontologia / Dentista', 'Nutrição'
];

const TIPOS_EXAMES = [
  'Hemograma Completo', 'Glicemia em Jejum', 'Colesterol e Triglicérides', 
  'Exame de Urina (EAS)', 'Parasitológico de Fezes', 'Raio-X de Tórax', 
  'Raio-X Odontológico', 'Ultrassonografia Abdominal', 'Ultrassonografia Pélvica', 
  'Eletrocardiograma (ECG)', 'Ecocardiograma', 'Mamografia', 'Tomografia Computadorizada'
];

const UNIDADES_FALLBACK = [
  { id: 1, nome: 'UBS Centro - Barra Mansa', usuario: 'admin.centro', senha: '123' },
  { id: 2, nome: 'UBS Ano Bom - Barra Mansa', usuario: 'admin.anobom', senha: '123' },
  { id: 3, nome: 'UBS Vila Maria - Barra Mansa', usuario: 'admin.vilamaria', senha: '123' },
  { id: 4, nome: 'UPA 24h - Barra Mansa', usuario: 'admin.upa', senha: '123' }
];

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [currentTab, setCurrentTab] = useState('solicitar');

  const [showPassword, setShowPassword] = useState(false);

  // CAPTCHA (NÃO SOU UM ROBÔ) - CIDADÃO E POSTO
  const [captchaCitizenDesafio, setCaptchaCitizenDesafio] = useState(() => gerarDesafioCaptcha());
  const [captchaCitizenResposta, setCaptchaCitizenResposta] = useState('');
  const [captchaCitizenChecked, setCaptchaCitizenChecked] = useState(false);

  const [captchaAdminDesafio, setCaptchaAdminDesafio] = useState(() => gerarDesafioCaptcha());
  const [captchaAdminResposta, setCaptchaAdminResposta] = useState('');
  const [captchaAdminChecked, setCaptchaAdminChecked] = useState(false);

  const resetCaptchaCitizen = () => {
    setCaptchaCitizenDesafio(gerarDesafioCaptcha());
    setCaptchaCitizenResposta('');
    setCaptchaCitizenChecked(false);
  };

  const resetCaptchaAdmin = () => {
    setCaptchaAdminDesafio(gerarDesafioCaptcha());
    setCaptchaAdminResposta('');
    setCaptchaAdminChecked(false);
  };

  // ESTADOS SINCRONIZADOS COM NEON E API CNES
  const [dbCidadaos, setDbCidadaos] = useState([]);
  const [dbPostos, setDbPostos] = useState(UNIDADES_FALLBACK);
  const [gradesDisponiveis, setGradesDisponiveis] = useState([]);
  const [agendamentos, setAgendamentos] = useState([]);
  const [exames, setExames] = useState([]);
  const [mensagensChat, setMensagensChat] = useState([]);

  const [usuarioChatSelecionadoPosto, setUsuarioChatSelecionadoPosto] = useState('');
  const [chatInput, setChatInput] = useState('');
  
  // MODAIS E FILTROS
  const [filtroDataAgenda, setFiltroDataAgenda] = useState('');
  const [modalWppAutoOpen, setModalWppAutoOpen] = useState(false);
  const [mensagemWppAuto, setMensagemWppAuto] = useState('');
  const [urlWppAuto, setUrlWppAuto] = useState('');

  const [filtroGradeEspecialidade, setFiltroGradeEspecialidade] = useState('');
  const [filtroGradeMedico, setFiltroGradeMedico] = useState('');
  const [filtroGradeData, setFiltroGradeData] = useState('');

  const [filtroExameCpf, setFiltroExameCpf] = useState('');
  const [filtroExameTipo, setFiltroExameTipo] = useState('');

  const [modalRecusaOpen, setModalRecusaOpen] = useState(false);
  const [agendamentoRecusaId, setAgendamentoRecusaId] = useState(null);
  const [textoMotivoRecusa, setTextoMotivoRecusa] = useState('');

  const [modalDesistenciaOpen, setModalDesistenciaOpen] = useState(false);
  const [agendamentoDesistenciaId, setAgendamentoDesistenciaId] = useState(null);
  const [textoDesistencia, setTextoDesistencia] = useState('');

  // MODAL TERMOS LGPD
  const [modalLgpdOpen, setModalLgpdOpen] = useState(false);

  // FORMULÁRIOS
  const [formCitizen, setFormCitizen] = useState({ nome: '', cpf: '', cartaoSus: '', email: '', telefone: '', notificacaoPref: 'whatsapp', senha: '', lgpdAceite: false });
  const [formAdmin, setFormAdmin] = useState({ usuario: '', senha: '' });
  const [loggedUserData, setLoggedUserData] = useState(null);

  const [solicitacao, setSolicitacao] = useState({ posto: 'UBS Centro - Barra Mansa', tipo: 'Consulta', especialidade: ESPECIALIDADES_CONSULTA[0], gradeIdSelecionada: '' });
  const [novoLaudo, setNovoLaudo] = useState({ cpf: '', tipoExame: TIPOS_EXAMES[0], arquivoAnexado: null });
  const [novaGrade, setNovaGrade] = useState({ categoria: 'Consulta', especialidade: ESPECIALIDADES_CONSULTA[0], medico: '', data: '', horario: '08:00', vagas: 10 });

  useEffect(() => {
    fetchPostosUnificados();
    fetchCidadaosneonDb();
    fetchAgendamentosneonDb();
    fetchGradesneonDb();
    fetchExamesneonDb();
  }, []);

  // PUXA POSTOS DO BANCO NEON + TODAS AS UNIDADES PÚBLICAS DE BARRA MANSA VIA SERVIDOR (/api/db)
  async function fetchPostosUnificados() {
    let listaFinal = [...UNIDADES_FALLBACK];

    try {
      const { data: postosBanco } = await neonDb.from('postos_saude').select('*');
      if (postosBanco && postosBanco.length > 0) {
        listaFinal = [...postosBanco];
      }
    } catch (err) {
      console.error("Erro ao carregar postos do banco:", err);
    }

    try {
      const resCnes = await fetch('/api/db?action=cnes_bm');
      if (resCnes.ok) {
        const jsonCnes = await resCnes.json();
        const unidadesSus = jsonCnes?.data || [];

        const nomesExistentes = new Set(listaFinal.map(p => p.nome.toLowerCase()));
        unidadesSus.forEach(u => {
          if (!nomesExistentes.has(u.nome.toLowerCase())) {
            nomesExistentes.add(u.nome.toLowerCase());
            listaFinal.push({
              id: u.id,
              nome: u.nome,
              usuario: `cnes.${u.cnes}`,
              senha: '123'
            });
          }
        });
      }
    } catch (err) {
      console.warn("Falha ao consultar rota CNES no servidor:", err);
    }

    setDbPostos(listaFinal);
    if (listaFinal.length > 0) {
      setSolicitacao(prev => ({ ...prev, posto: listaFinal[0].nome }));
    }
  }

  async function fetchGradesneonDb() {
    try {
      const { data } = await neonDb.from('grades').select('*');
      if (data) {
        setGradesDisponiveis(data.map(g => ({
          id: g.id,
          posto: g.posto,
          categoria: g.categoria,
          especialidade: g.especialidade,
          medico: g.medico,
          data: g.data,
          horario: g.horario,
          vagas: Number(g.vagas) || 0
        })));
      }
    } catch (err) {
      console.error("Erro ao carregar grades:", err);
    }
  }

  async function fetchCidadaosneonDb() {
    try {
      const { data } = await neonDb.from('cidadaos').select('*');
      if (data) {
        const mapeados = data.map(c => ({
          id: c.id,
          nome: c.nome,
          cpf: formatarCPF(c.cpf),
          cartaoSus: c.cartao_sus || c.cartaoSus,
          telefone: c.telefone,
          email: c.email,
          senha: c.senha_hash || c.senha || '123',
          notificacaoPref: c.notificacao_pref || 'whatsapp'
        }));
        setDbCidadaos(mapeados);
      }
    } catch (err) {
      console.error("Erro ao carregar cidadãos:", err);
    }
  }

  async function fetchExamesneonDb() {
    try {
      const { data } = await neonDb.from('exames').select('*');
      if (data) {
        setExames(data.map(ex => ({
          id: ex.id,
          cpf: ex.cpf ? formatarCPF(ex.cpf) : '',
          cidadaoId: ex.cidadao_id,
          data: ex.data_exame || ex.criado_em,
          exame: ex.tipo_exame || ex.exame,
          local: ex.local || 'Unidade de Saúde',
          status: ex.status || 'Pronto',
          arquivo: ex.arquivo || 'laudo.pdf'
        })));
      }
    } catch (err) {
      console.error("Erro ao carregar exames:", err);
    }
  }

  async function fetchAgendamentosneonDb() {
    try {
      const [{ data }, { data: cidadaosData }, { data: postosData }] = await Promise.all([
        neonDb.from('agendamentos').select('*'),
        neonDb.from('cidadaos').select('*'),
        neonDb.from('postos_saude').select('*')
      ]);
      const mapaCidadaos = new Map((cidadaosData || []).map(c => [String(c.id), c]));
      const mapaPostos = new Map((postosData || []).map(p => [String(p.id), p.nome]));

      if (data) {
        const mapeados = data.map(a => {
          const cid = mapaCidadaos.get(String(a.cidadao_id));
          const nomePosto = a.posto_nome || mapaPostos.get(String(a.posto_id)) || 'UBS Centro - Barra Mansa';
          return {
            id: a.id,
            cidadaoId: a.cidadao_id,
            postoId: a.posto_id,
            cidadao: cid?.nome || 'Cidadão',
            cpf: cid?.cpf ? formatarCPF(cid.cpf) : '',
            cartaoSus: cid?.cartao_sus || cid?.cartaoSus || '',
            telefone: cid?.telefone || '',
            tipo: a.tipo || 'Consulta',
            especialidade: a.especialidade,
            posto: nomePosto,
            data: a.data_agendamento,
            horario: a.horario || '08:00',
            status: a.status || 'Pendente',
            motivoRecusado: a.motivo_recusado || '',
            confirmacaoCidadao: a.confirmacao_cidadao || 'pendente',
            justificativaDesistencia: a.justificativa_desistencia || '',
            situacaoAtendimento: a.situacao_atendimento || 'pendente',
            motivoNaoConcluido: a.motivo_nao_concluido || '',
            gradeId: a.grade_id
          };
        });
        setAgendamentos(mapeados);
      }
    } catch (err) {
      console.error("Erro ao carregar agendamentos:", err);
    }
  }

  // ABRE DIRETO NO WHATSAPP WEB OU APP SEM TELA INTERMEDIÁRIA DE PERMISSÃO
  const dispararNotificacaoStatus = (item, status, motivoRecusa = '') => {
    const dataBr = formatarDataBR(item.data);
    let msg = '';
    
    if (status === 'Aprovado') {
      msg = `[MEDTECH BM - MUNICIPAL]\nOlá ${item.cidadao}!\n\nSua solicitação de ${item.especialidade} foi APROVADA!\n\nLocal: ${item.posto}\nData/Hora: ${dataBr} às ${item.horario}h\nDocumentos: RG, CPF e Cartão SUS (${item.cartaoSus}).\n\nAcesse o portal MedTech BM para confirmar sua presença!`;
    } else {
      msg = `[MEDTECH BM - MUNICIPAL]\nOlá ${item.cidadao}.\nInfelizmente sua solicitação de ${item.especialidade} para o dia ${dataBr} foi RECUSADA pelo posto ${item.posto}.\n\nMotivo do Indeferimento: ${motivoRecusa}\n\nAcesse o site para escolher uma nova data.`;
    }

    const cidEncontrado = dbCidadaos.find(c => c.id === item.cidadaoId || (c.cpf && c.cpf === item.cpf));
    const telBruto = item.telefone || cidEncontrado?.telefone || '';
    const telLimpo = telBruto.replace(/\D/g, '');
    const telCompleto = telLimpo ? (telLimpo.startsWith('55') && telLimpo.length >= 12 ? telLimpo : `55${telLimpo}`) : '';
    
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const linkWpp = telCompleto 
      ? (isMobile 
          ? `whatsapp://send?phone=${telCompleto}&text=${encodeURIComponent(msg)}` 
          : `https://web.whatsapp.com/send?phone=${telCompleto}&text=${encodeURIComponent(msg)}`)
      : '';

    setMensagemWppAuto(msg);
    setUrlWppAuto(linkWpp);
    setModalWppAutoOpen(true);

    if (linkWpp) {
      window.open(linkWpp, '_blank', 'noopener,noreferrer');
    }
  };

  // LOGIN CIDADÃO (SOMENTE CPF COM 11 DÍGITOS, SENHA E CAPTCHA)
  const handleLoginCitizen = async (e) => {
    e.preventDefault();
    const limparNumeros = (val) => (val || "").replace(/\D/g, "");
    const cpfDigitado = limparNumeros(formCitizen.cpf);
    const senhaDigitada = (formCitizen.senha || "").trim();

    if (!isCpfValido(cpfDigitado)) {
      return alert("Informe um CPF válido com exatamente 11 dígitos numéricos.");
    }

    if (!senhaDigitada) {
      return alert("Preencha a Senha.");
    }

    if (!captchaCitizenChecked || Number(captchaCitizenResposta) !== captchaCitizenDesafio.soma) {
      resetCaptchaCitizen();
      return alert("Confirme o captcha 'Não sou um robô' respondendo a soma corretamente.");
    }

    try {
      const { data, error: erroLogin } = await neonDb.from("cidadaos").select("*");
      if (erroLogin) return alert("Erro ao conectar ao banco.");
      
      const lista = data || [];
      const encontrado = lista.find(u => limparNumeros(u.cpf) === cpfDigitado);

      if (!encontrado) {
        resetCaptchaCitizen();
        return alert("CPF não cadastrado.");
      }

      const senhaBanco = String(encontrado.senha_hash || encontrado.senha || "").trim();
      if (senhaBanco && senhaBanco !== senhaDigitada) {
        resetCaptchaCitizen();
        return alert("Senha incorreta.");
      }

      const userMapeado = {
        id: encontrado.id,
        nome: encontrado.nome,
        cpf: formatarCPF(encontrado.cpf),
        cartaoSus: encontrado.cartao_sus || encontrado.cartaoSus,
        telefone: encontrado.telefone,
        email: encontrado.email,
        senha: senhaBanco || senhaDigitada,
        notificacaoPref: encontrado.notificacao_pref || "whatsapp"
      };

      resetCaptchaCitizen();
      setLoggedUserData(userMapeado);
      setCurrentUser("citizen");
      setCurrentTab("solicitar");
      await fetchAgendamentosneonDb();
      await fetchExamesneonDb();
    } catch (err) {
      resetCaptchaCitizen();
      alert("Erro ao realizar login.");
    }
  };

  // CADASTRO LIVRE DO CIDADÃO
  const handleRegisterCitizen = async (e) => {
    e.preventDefault();
    if (!isCpfValido(formCitizen.cpf)) {
      return alert("O CPF deve conter exatamente 11 dígitos numéricos.");
    }
    if (!formCitizen.lgpdAceite) {
      setModalLgpdOpen(true);
      return;
    }
    
    try {
      const { error } = await neonDb.from('cidadaos').insert([
        { 
          nome: formCitizen.nome, 
          cpf: formatarCPF(formCitizen.cpf), 
          cartao_sus: formCitizen.cartaoSus, 
          telefone: formCitizen.telefone, 
          email: formCitizen.email || `${formCitizen.cpf.replace(/\D/g, '')}@medtech.bm`,
          senha_hash: formCitizen.senha || '123456'
        }
      ]);

      if (error) throw error;
      
      await fetchCidadaosneonDb();
      alert('Cadastrado com sucesso!');
      setFormCitizen(prev => ({ ...prev, senha: '', lgpdAceite: false }));
      resetCaptchaCitizen();
      setAuthMode('login');
    } catch (err) {
      alert('Erro ao cadastrar.');
    }
  };

  // LOGIN EXCLUSIVO DO POSTO COM CAPTCHA
  const handleLoginAdmin = async (e) => {
    e.preventDefault();
    if (!captchaAdminChecked || Number(captchaAdminResposta) !== captchaAdminDesafio.soma) {
      resetCaptchaAdmin();
      return alert("Confirme o captcha 'Não sou um robô' respondendo a soma corretamente.");
    }

    try {
      const { data: postosBanco, error } = await neonDb.from('postos_saude').select('*');
      if (error) throw error;

      const listaPostos = (postosBanco && postosBanco.length > 0) ? postosBanco : dbPostos;
      const posto = listaPostos.find(
        p => p.usuario?.trim().toLowerCase() === formAdmin.usuario.trim().toLowerCase() && p.senha === formAdmin.senha
      );

      if (!posto) {
        resetCaptchaAdmin();
        return alert('Usuário ou senha inválidos.');
      }

      resetCaptchaAdmin();
      setLoggedUserData({
        id: posto.id,
        unidade: posto.nome,
        usuario: posto.usuario
      });
      setCurrentUser('admin');
      setCurrentTab('fila_admin');
      await fetchAgendamentosneonDb();
      await fetchGradesneonDb();
      await fetchCidadaosneonDb();
      await fetchExamesneonDb();
    } catch (err) {
      resetCaptchaAdmin();
      alert('Erro ao acessar unidade.');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setSelectedProfile(null);
    setLoggedUserData(null);
    setAuthMode('login');
    setFormAdmin({ usuario: '', senha: '' });
    resetCaptchaCitizen();
    resetCaptchaAdmin();
  };

  // APROVAR / REPROVAR NO NEON
  const handleAprovarSolicitacao = async (item) => {
    try {
      await neonDb.from('agendamentos').update({ status: 'Aprovado' }).eq('id', item.id);
      setAgendamentos(agendamentos.map(a => a.id === item.id ? { ...a, status: 'Aprovado' } : a));
      dispararNotificacaoStatus(item, 'Aprovado');
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenModalRecusa = (id) => {
    setAgendamentoRecusaId(id);
    setTextoMotivoRecusa('');
    setModalRecusaOpen(true);
  };

  const handleConfirmarRecusa = async (e) => {
    e.preventDefault();
    if (!textoMotivoRecusa.trim()) return alert('Informe o motivo.');

    const itemRecusado = agendamentos.find(a => a.id === agendamentoRecusaId);
    
    try {
      await neonDb.from('agendamentos').update({ status: 'Recusado', motivo_recusado: textoMotivoRecusa }).eq('id', agendamentoRecusaId);
      setAgendamentos(agendamentos.map(a => a.id === agendamentoRecusaId ? { ...a, status: 'Recusado', motivoRecusado: textoMotivoRecusa } : a));
      setModalRecusaOpen(false);
      dispararNotificacaoStatus(itemRecusado, 'Recusado', textoMotivoRecusa);
    } catch (err) {
      console.error(err);
    }
  };

  const handleConfirmarPresencaCidadao = async (id) => {
    try {
      await neonDb.from('agendamentos').update({ confirmacao_cidadao: 'confirmado' }).eq('id', id);
      setAgendamentos(agendamentos.map(a => a.id === id ? { ...a, confirmacaoCidadao: 'confirmado' } : a));
      alert('Presença confirmada com sucesso!');
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenModalDesistencia = (id) => {
    setAgendamentoDesistenciaId(id);
    setTextoDesistencia('');
    setModalDesistenciaOpen(true);
  };

  const handleSalvarDesistencia = async (e) => {
    e.preventDefault();
    if (!textoDesistencia.trim()) return alert('Informe o motivo.');

    try {
      await neonDb.from('agendamentos').update({ 
        confirmacao_cidadao: 'desistiu', 
        justificativa_desistencia: textoDesistencia,
        status: 'Cancelado pelo Cidadão'
      }).eq('id', agendamentoDesistenciaId);
    } catch (err) {
      console.error("Erro ao salvar desistência:", err);
    }

    setAgendamentos(agendamentos.map(a => {
      if (a.id === agendamentoDesistenciaId) {
        return { 
          ...a, 
          confirmacaoCidadao: 'desistiu', 
          justificativaDesistencia: textoDesistencia, 
          status: 'Cancelado pelo Cidadão' 
        };
      }
      return a;
    }));

    setModalDesistenciaOpen(false);
    alert('Cancelado com sucesso!');
  };

  // ASSISTENTE IA INTELIGENTE (RESPONDE DÚVIDAS DO SISTEMA E SUGERE ATENDIMENTO HUMANO)
  function gerarRespostaIA(pergunta) {
    const txt = pergunta
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (/(agend|marcar|consulta|exame)/.test(txt) && /(como|onde|fazer|quero|posso)/.test(txt)) {
      return '🤖 IA MedTech: Para agendar, clique em "Solicitar Agendamento" no menu à esquerda, escolha a unidade de saúde de Barra Mansa, o tipo (Consulta ou Exame), a especialidade e o horário disponível na grade.';
    }
    if (/(exame|laudo|resultado|pdf|baixar)/.test(txt)) {
      return '🤖 IA MedTech: Seus resultados ficam na aba "Meus Exames" no menu lateral. Quando o posto anexar o arquivo, o botão "Baixar PDF" aparecerá lá.';
    }
    if (/(status|confirm|presenca|aprovad|pendente|cancel)/.test(txt)) {
      return '🤖 IA MedTech: Acesse "Status e Confirmação" no menu à esquerda para acompanhar se seu pedido está Pendente ou Aprovado e confirmar sua presença 1 dia antes.';
    }
    if (/(documento|cartao|sus|cpf|levar)/.test(txt)) {
      return '🤖 IA MedTech: No dia do atendimento, leve RG ou CNH com foto, CPF, Cartão do SUS e o pedido médico (em caso de exames).';
    }
    if (/(horario|funcionamento|abre|fecha|endereco)/.test(txt)) {
      return '🤖 IA MedTech: As UBSs de Barra Mansa funcionam geralmente de segunda a sexta, das 07h às 17h (a UPA 24h funciona todos os dias). Para horários específicos desta unidade, clique em "Falar com o Posto".';
    }
    if (/(perfil|telefone|whatsapp|senha|notificac)/.test(txt)) {
      return '🤖 IA MedTech: Você pode atualizar seu telefone/WhatsApp na aba "Meu Perfil / Notificações" no menu à esquerda.';
    }

    return '🤖 IA MedTech: Essa é uma dúvida específica que precisa da equipe da unidade. Clique no botão laranja "Falar com o Posto" no canto superior direito para iniciar o atendimento humano.';
  }

  const handleOpcaoIA = (opcao, textoPergunta) => {
    const dataHoraAtual = `${formatarDataBR(new Date().toISOString().split('T')[0])} às ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    let respostaIa = '';

    if (opcao === 1) {
      respostaIa = '🤖 IA MedTech: Para agendar, clique em "Solicitar Agendamento" no menu à esquerda, escolha o posto, o tipo (Consulta ou Exame), a especialidade e uma vaga disponível.';
    } else if (opcao === 2) {
      respostaIa = '🤖 IA MedTech: Seus laudos ficam na aba "Meus Exames". Quando a unidade anexar o PDF, você poderá baixar por lá.';
    } else if (opcao === 3) {
      respostaIa = '🤖 IA MedTech: As UBSs funcionam de segunda a sexta, das 07h às 17h. Para detalhes específicos da sua unidade, clique em "Falar com o Posto".';
    } else if (opcao === 4) {
      respostaIa = '🤖 IA MedTech: Leve documento oficial com foto (RG/CNH), CPF, Cartão Nacional do SUS e o pedido médico.';
    } else {
      respostaIa = gerarRespostaIA(textoPergunta);
    }

    setMensagensChat(prev => [
      ...prev,
      { id: Date.now(), cpf: loggedUserData.cpf, nomeCidadao: loggedUserData.nome, postoDestino: solicitacao.posto, remetente: loggedUserData.nome, texto: textoPergunta, dataHora: dataHoraAtual, lidaPeloPosto: true, solicitouHumano: false },
      { id: Date.now() + 1, cpf: loggedUserData.cpf, nomeCidadao: loggedUserData.nome, postoDestino: solicitacao.posto, remetente: 'Assistente IA MedTech', texto: respostaIa, dataHora: dataHoraAtual, lidaPeloPosto: true, solicitouHumano: false }
    ]);
  };

  const handleSolicitarAtendimentoHumano = () => {
    const dataHoraAtual = `${formatarDataBR(new Date().toISOString().split('T')[0])} às ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    const msgHumano = {
      id: Date.now(),
      cpf: loggedUserData.cpf,
      nomeCidadao: loggedUserData.nome,
      postoDestino: solicitacao.posto,
      remetente: loggedUserData.nome,
      texto: `⚠️ SOLICITAÇÃO: Solicito atendimento humano com a equipe da unidade [${solicitacao.posto}].`,
      dataHora: dataHoraAtual,
      lidaPeloPosto: false,
      solicitouHumano: true
    };

    setMensagensChat(prev => [...prev, msgHumano]);
    alert('Solicitação enviada com sucesso!');
  };

  const handleSendChatPosto = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !usuarioChatSelecionadoPosto) return;

    const dataHoraAtual = `${formatarDataBR(new Date().toISOString().split('T')[0])} às ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    const novaMsg = {
      id: Date.now(),
      cpf: usuarioChatSelecionadoPosto,
      nomeCidadao: pacientesComAtendimentoHumanoDoPosto.find(c => c.cpf === usuarioChatSelecionadoPosto)?.nome || 'Cidadão',
      postoDestino: loggedUserData.unidade,
      remetente: `Equipe - ${loggedUserData.unidade}`,
      texto: chatInput,
      dataHora: dataHoraAtual,
      lidaPeloPosto: true,
      solicitouHumano: true
    };

    setMensagensChat(prev => prev.map(m => (m.cpf === usuarioChatSelecionadoPosto && m.postoDestino === loggedUserData.unidade) ? { ...m, lidaPeloPosto: true } : m).concat(novaMsg));
    setChatInput('');
  };

  const handleUpdatePerfil = (e) => {
    e.preventDefault();
    const atualizados = dbCidadaos.map(u => u.cpf === loggedUserData.cpf ? loggedUserData : u);
    setDbCidadaos(atualizados);
    alert('Salvo com sucesso!');
  };

  const handleUploadLaudo = async (e) => {
    e.preventDefault();
    if (!isCpfValido(novoLaudo.cpf)) return alert('Informe um CPF válido com 11 dígitos numéricos.');
    if (!novoLaudo.arquivoAnexado) return alert('Anexe o PDF.');

    const limparCpf = (v) => String(v || '').replace(/\D/g, '');
    const cpfLimpo = limparCpf(novoLaudo.cpf);
    const pacienteEncontrado = dbCidadaos.find(c => limparCpf(c.cpf) === cpfLimpo);
    const dataHojeISO = new Date().toISOString().split('T')[0];
    const cpfFormatado = formatarCPF(novoLaudo.cpf);

    try {
      const { error } = await neonDb.from('exames').insert([
        {
          cidadao_id: pacienteEncontrado?.id || null,
          cpf: cpfFormatado,
          tipo_exame: novoLaudo.tipoExame,
          local: loggedUserData?.unidade,
          data_exame: dataHojeISO,
          status: 'Pronto',
          arquivo: novoLaudo.arquivoAnexado.name
        }
      ]);
      if (error) throw error;
      await fetchExamesneonDb();
    } catch (err) {
      console.warn('Falha ao persistir exame no Neon, mantendo localmente:', err);
      const novo = {
        id: Date.now(),
        cpf: cpfFormatado,
        cidadaoId: pacienteEncontrado?.id || null,
        data: formatarDataBR(dataHojeISO),
        exame: novoLaudo.tipoExame,
        local: loggedUserData?.unidade,
        status: 'Pronto',
        arquivo: novoLaudo.arquivoAnexado.name
      };
      setExames([novo, ...exames]);
    }

    alert('Enviado com sucesso!');
    setNovoLaudo({ cpf: '', tipoExame: TIPOS_EXAMES[0], arquivoAnexado: null });
  };

  // AGENDAMENTO SALVO NO NEON
  const handleSolicitarAgendamento = async (e) => {
    e.preventDefault();
    if (!solicitacao.gradeIdSelecionada) return alert('Selecione uma vaga.');
    
    const gradeEscolhida = gradesDisponiveis.find(g => String(g.id) === String(solicitacao.gradeIdSelecionada));
    const postoSelecionadoObj = dbPostos.find(p => p.nome === solicitacao.posto);

    let idCidadaoBanco = loggedUserData?.id;
    if (!idCidadaoBanco) {
      const { data: todosCidadaos } = await neonDb.from('cidadaos').select('id,cpf');
      const limparCpf = (v) => (v || '').replace(/\D/g, '');
      const cidadaoBanco = (todosCidadaos || []).find(c => limparCpf(c.cpf) === limparCpf(loggedUserData?.cpf));
      if (cidadaoBanco) idCidadaoBanco = cidadaoBanco.id;
    }

    if (!idCidadaoBanco) {
      return alert('Cidadão não encontrado.');
    }

    try {
      const { error } = await neonDb.from('agendamentos').insert([
        {
          cidadao_id: idCidadaoBanco,
          posto_id: postoSelecionadoObj?.id || 1,
          posto_nome: solicitacao.posto,
          grade_id: null,
          tipo: solicitacao.tipo,
          especialidade: solicitacao.especialidade,
          data_agendamento: gradeEscolhida.data,
          horario: gradeEscolhida.horario,
          status: 'Pendente',
          confirmacao_cidadao: 'pendente',
          situacao_atendimento: 'pendente'
        }
      ]);
      if (error) throw error;

      if (gradeEscolhida?.id) {
        const novasVagas = Math.max(0, Number(gradeEscolhida.vagas) - 1);
        await neonDb.from("grades").update({ vagas: novasVagas }).eq("id", gradeEscolhida.id);
        await fetchGradesneonDb();
      }
      await fetchAgendamentosneonDb();
      alert('Enviado com sucesso!');
      setCurrentTab('fila');
    } catch (err) {
      alert('Erro ao salvar agendamento.');
    }
  };

  const handlePublicarGrade = async (e) => {
    e.preventDefault();
    try {
      const { error } = await neonDb.from('grades').insert([
        {
          posto: loggedUserData.unidade,
          categoria: novaGrade.categoria,
          especialidade: novaGrade.especialidade,
          medico: novaGrade.medico,
          data: novaGrade.data,
          horario: novaGrade.horario,
          vagas: Number(novaGrade.vagas)
        }
      ]);
      if (error) throw error;
      await fetchGradesneonDb();
      alert('Salvo com sucesso!');
    } catch (err) {
      alert('Erro ao salvar.');
    }
  };

  const handleExcluirGrade = async (id) => {
    try {
      await neonDb.from('grades').delete().eq('id', id);
      setGradesDisponiveis(gradesDisponiveis.filter(g => g.id !== id));
    } catch (err) {
      console.error("Erro ao excluir grade:", err);
    }
  };

  const solicitacoesDoPosto = agendamentos.filter(
    a => a.posto === loggedUserData?.unidade || (loggedUserData?.id && String(a.postoId) === String(loggedUserData.id))
  );

  const pacientesComAtendimentoHumanoDoPosto = Array.from(
    new Map(
      mensagensChat
        .filter(m => m.postoDestino === loggedUserData?.unidade && m.solicitouHumano && m.cpf)
        .map(m => [
          m.cpf,
          {
            cpf: m.cpf,
            nome: m.nomeCidadao || dbCidadaos.find(c => c.cpf === m.cpf)?.nome || 'Paciente'
          }
        ])
    ).values()
  );

  const gradesDoPostoFiltradas = gradesDisponiveis.filter(g => {
    if (g.posto !== loggedUserData?.unidade) return false;
    if (filtroGradeEspecialidade && g.especialidade !== filtroGradeEspecialidade) return false;
    if (filtroGradeMedico && !g.medico?.toLowerCase().includes(filtroGradeMedico.toLowerCase())) return false;
    if (filtroGradeData && formatarDataBR(g.data) !== formatarDataBR(filtroGradeData)) return false;
    return true;
  });

  // =========================================================
  // TELA DE ENTRADA / LOGIN
  // =========================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#12161b] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="text-center mb-6 flex flex-col items-center">
          <MedTechLogo isLarge={true} />
          <p className="text-slate-400 text-xs sm:text-sm font-medium mt-3">
            Sistema Unificado de Agendamentos e Exames - Barra Mansa / RJ
          </p>
        </div>

        {!selectedProfile ? (
          <div className="w-full max-w-2xl">
            <h3 className="text-center text-slate-300 text-xs font-semibold mb-6 uppercase tracking-wider">
              Selecione o perfil de acesso
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div 
                onClick={() => { setSelectedProfile('citizen'); setAuthMode('login'); resetCaptchaCitizen(); }}
                className="bg-slate-800/80 hover:bg-slate-800 border-2 border-blue-600/40 hover:border-blue-500 rounded-2xl p-6 cursor-pointer transition-all flex flex-col items-center text-center group"
              >
                <div className="bg-blue-600/20 p-4 rounded-2xl mb-4">
                  <User className="w-10 h-10 text-blue-400" />
                </div>
                <h2 className="text-xl font-bold text-white mb-2">Portal do Cidadão</h2>
                <p className="text-xs text-slate-400 mb-6">Crie sua conta ou entre para solicitar consultas e exames pelo SUS.</p>
                <span className="mt-auto bg-[#0056b3] text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow">
                  ACESSAR COMO CIDADÃO
                </span>
              </div>

              <div 
                onClick={() => { setSelectedProfile('admin'); setAuthMode('login'); resetCaptchaAdmin(); }}
                className="bg-slate-800/80 hover:bg-slate-800 border-2 border-emerald-600/40 hover:border-emerald-500 rounded-2xl p-6 cursor-pointer transition-all flex flex-col items-center text-center group"
              >
                <div className="bg-emerald-600/20 p-4 rounded-2xl mb-4">
                  <Building2 className="w-10 h-10 text-emerald-400" />
                </div>
                <h2 className="text-xl font-bold text-white mb-2">Postos de Saúde</h2>
                <p className="text-xs text-slate-400 mb-6">Acesso restrito para equipes autorizadas das unidades de Barra Mansa.</p>
                <span className="mt-auto bg-emerald-600 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> ACESSO RESTRITO POSTO
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md">
            <button onClick={() => setSelectedProfile(null)} className="text-slate-400 hover:text-white text-xs font-semibold mb-4 flex items-center gap-1.5">
              <ArrowLeft className="w-4 h-4" /> Voltar
            </button>

            {/* CIDADÃO */}
            {selectedProfile === 'citizen' && (
              <div className="bg-white rounded-2xl p-6 shadow-2xl border-t-8 border-[#0056b3]">
                <div className="flex items-center justify-between mb-4">
                  <div className="bg-blue-50 p-2.5 rounded-xl"><User className="w-6 h-6 text-[#0056b3]" /></div>
                  <div className="flex gap-2">
                    <button onClick={() => { setAuthMode('login'); resetCaptchaCitizen(); }} className={`text-xs px-3 py-1.5 rounded-lg font-bold ${authMode === 'login' ? 'bg-[#0056b3] text-white' : 'text-slate-600'}`}>Login</button>
                    <button onClick={() => setAuthMode('register')} className={`text-xs px-3 py-1.5 rounded-lg font-bold ${authMode === 'register' ? 'bg-[#0056b3] text-white' : 'text-slate-600'}`}>Cadastrar</button>
                  </div>
                </div>

                {authMode === 'login' ? (
                  <form onSubmit={handleLoginCitizen} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-600">CPF</label>
                        {formCitizen.cpf.length > 0 && (
                          <span className={`text-[10px] font-bold ${isCpfValido(formCitizen.cpf) ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {formCitizen.cpf.replace(/\D/g, '').length}/11 dígitos
                          </span>
                        )}
                      </div>
                      <input 
                        type="text" 
                        inputMode="numeric"
                        maxLength={14}
                        placeholder="000.000.000-00" 
                        value={formCitizen.cpf} 
                        onChange={e => setFormCitizen({...formCitizen, cpf: formatarCPF(e.target.value)})} 
                        className={`w-full border rounded-lg p-2.5 text-sm text-slate-800 outline-none ${formCitizen.cpf.length > 0 && !isCpfValido(formCitizen.cpf) ? 'border-amber-400' : 'border-slate-300'}`}
                        required 
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Senha</label>
                      <div className="relative">
                        <input 
                          type={showPassword ? "text" : "password"} 
                          placeholder="••••••••" 
                          value={formCitizen.senha} 
                          onChange={e => setFormCitizen({...formCitizen, senha: e.target.value})} 
                          className="w-full border rounded-lg p-2.5 text-sm text-slate-800 pr-10" 
                          required 
                        />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-slate-400">
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* CAPTCHA NÃO SOU UM ROBÔ - PACIENTE */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={captchaCitizenChecked}
                            onChange={e => setCaptchaCitizenChecked(e.target.checked)}
                            className="w-4 h-4 accent-[#0056b3] cursor-pointer"
                            required
                          />
                          <span className="text-xs font-bold text-slate-700">Não sou um robô</span>
                        </label>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-semibold">
                          <ShieldCheck className="w-4 h-4 text-[#0056b3]" />
                          <span>reCAPTCHA</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1 border-t border-slate-200/80">
                        <span className="text-xs font-semibold text-slate-600">
                          Resolva: <strong className="text-slate-900">{captchaCitizenDesafio.a} + {captchaCitizenDesafio.b} =</strong>
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          placeholder="?"
                          value={captchaCitizenResposta}
                          onChange={e => setCaptchaCitizenResposta(e.target.value)}
                          className="w-16 border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-center text-slate-800 bg-white outline-none"
                          required
                        />
                        <button
                          type="button"
                          onClick={resetCaptchaCitizen}
                          title="Gerar novo desafio"
                          className="ml-auto text-slate-400 hover:text-[#0056b3] p-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <button 
                      type="submit" 
                      disabled={!isCpfValido(formCitizen.cpf) || !captchaCitizenChecked || Number(captchaCitizenResposta) !== captchaCitizenDesafio.soma}
                      className="w-full bg-[#0056b3] hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold py-3 rounded-lg text-sm transition"
                    >
                      ENTRAR NO SISTEMA
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterCitizen} className="space-y-3">
                    <input type="text" placeholder="Nome Completo" value={formCitizen.nome} onChange={e => setFormCitizen({...formCitizen, nome: e.target.value})} className="w-full border rounded-lg p-2 text-sm text-slate-800" required />
                    <div>
                      <input 
                        type="text" 
                        inputMode="numeric"
                        maxLength={14}
                        placeholder="CPF (000.000.000-00)" 
                        value={formCitizen.cpf} 
                        onChange={e => setFormCitizen({...formCitizen, cpf: formatarCPF(e.target.value)})} 
                        className="w-full border rounded-lg p-2 text-sm text-slate-800" 
                        required 
                      />
                      {formCitizen.cpf.length > 0 && (
                        <p className={`text-[10px] mt-0.5 font-bold ${isCpfValido(formCitizen.cpf) ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {isCpfValido(formCitizen.cpf) ? 'CPF completo (11 dígitos)' : `Digite os 11 dígitos (${formCitizen.cpf.replace(/\D/g, '').length}/11)`}
                        </p>
                      )}
                    </div>
                    <input type="text" placeholder="Cartão SUS" value={formCitizen.cartaoSus} onChange={e => setFormCitizen({...formCitizen, cartaoSus: e.target.value})} className="w-full border rounded-lg p-2 text-sm text-slate-800" required />
                    <input type="text" placeholder="WhatsApp (DDD+Número)" value={formCitizen.telefone} onChange={e => setFormCitizen({...formCitizen, telefone: e.target.value})} className="w-full border rounded-lg p-2 text-sm text-slate-800" required />
                    <div className="relative">
                      <input type={showPassword ? "text" : "password"} placeholder="Senha" value={formCitizen.senha} onChange={e => setFormCitizen({...formCitizen, senha: e.target.value})} className="w-full border rounded-lg p-2 text-sm text-slate-800 pr-10" required />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-2.5 text-slate-400">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                    </div>

                    <div 
                      onClick={() => {
                        if (!formCitizen.lgpdAceite) {
                          setModalLgpdOpen(true);
                        } else {
                          setFormCitizen({ ...formCitizen, lgpdAceite: false });
                        }
                      }}
                      className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-blue-50/50 transition select-none"
                    >
                      <input 
                        type="checkbox" 
                        checked={formCitizen.lgpdAceite} 
                        readOnly
                        className="cursor-pointer accent-[#0056b3] w-4 h-4" 
                      /> 
                      <span>
                        Li e aceito os <strong className="text-[#0056b3] underline">termos da LGPD</strong>
                      </span>
                    </div>

                    <button 
                      type="submit" 
                      disabled={!formCitizen.lgpdAceite || !isCpfValido(formCitizen.cpf)}
                      className={`w-full font-bold py-2.5 rounded-lg text-sm transition ${
                        formCitizen.lgpdAceite && isCpfValido(formCitizen.cpf)
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow cursor-pointer' 
                          : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      CADASTRAR E SALVAR
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* POSTO DE SAÚDE: SOMENTE LOGIN + CAPTCHA */}
            {selectedProfile === 'admin' && (
              <div className="bg-[#1a1e24] rounded-2xl p-6 shadow-2xl border-t-8 border-emerald-600 text-slate-100">
                <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-800">
                  <div className="bg-emerald-950/80 border border-emerald-700/50 p-2.5 rounded-xl">
                    <Building2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-white">Acesso Restrito - Unidade de Saúde</h3>
                    <p className="text-[11px] text-slate-400">Credenciais fornecidas exclusivamente pela TI / Coordenação.</p>
                  </div>
                </div>

                <form onSubmit={handleLoginAdmin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">Login Institucional do Posto</label>
                    <input 
                      type="text" 
                      placeholder="Ex: admin.anobom" 
                      value={formAdmin.usuario} 
                      onChange={e => setFormAdmin({...formAdmin, usuario: e.target.value})} 
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100" 
                      required 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">Senha de Acesso</label>
                    <div className="relative">
                      <input 
                        type={showPassword ? "text" : "password"} 
                        placeholder="••••••••" 
                        value={formAdmin.senha} 
                        onChange={e => setFormAdmin({...formAdmin, senha: e.target.value})} 
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100 pr-10" 
                        required 
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-slate-400">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* CAPTCHA NÃO SOU UM ROBÔ - POSTO DE SAÚDE */}
                  <div className="bg-slate-900/90 border border-slate-700 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={captchaAdminChecked}
                          onChange={e => setCaptchaAdminChecked(e.target.checked)}
                          className="w-4 h-4 accent-emerald-500 cursor-pointer"
                          required
                        />
                        <span className="text-xs font-bold text-slate-200">Não sou um robô</span>
                      </label>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-semibold">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        <span>reCAPTCHA</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1.5 border-t border-slate-800">
                      <span className="text-xs font-semibold text-slate-400">
                        Resolva: <strong className="text-slate-100">{captchaAdminDesafio.a} + {captchaAdminDesafio.b} =</strong>
                      </span>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="?"
                        value={captchaAdminResposta}
                        onChange={e => setCaptchaAdminResposta(e.target.value)}
                        className="w-16 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-center text-slate-100 outline-none"
                        required
                      />
                      <button
                        type="button"
                        onClick={resetCaptchaAdmin}
                        title="Gerar novo desafio"
                        className="ml-auto text-slate-400 hover:text-emerald-400 p-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <button 
                    type="submit" 
                    disabled={!captchaAdminChecked || Number(captchaAdminResposta) !== captchaAdminDesafio.soma}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-bold py-3 rounded-lg text-sm shadow transition"
                  >
                    ENTRAR NA UNIDADE
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* MODAL EXPLICATIVO DA LGPD */}
        {modalLgpdOpen && (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
            <div className="bg-white w-full max-w-lg rounded-2xl p-6 text-slate-800 shadow-2xl border-t-8 border-[#0056b3]">
              <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-slate-200">
                <div className="bg-blue-100 p-2 rounded-lg">
                  <ShieldCheck className="w-6 h-6 text-[#0056b3]" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Termo de Consentimento e Privacidade (LGPD)</h3>
                  <p className="text-[11px] text-slate-500">Lei Geral de Proteção de Dados Pessoais — Lei nº 13.709/2018</p>
                </div>
              </div>

              <div className="space-y-3 text-xs text-slate-600 max-h-64 overflow-y-auto pr-1 leading-relaxed">
                <p>
                  Ao realizar seu cadastro no portal <strong>MedTech BM</strong>, você concorda com o tratamento dos seus dados pessoais e sensíveis de saúde pela Secretaria Municipal de Saúde de Barra Mansa / RJ, exclusivamente para as seguintes finalidades:
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li><strong>Identificação no SUS:</strong> Validação do seu CPF e Cartão Nacional de Saúde (Cartão SUS) para marcação de consultas e exames na rede municipal.</li>
                  <li><strong>Comunicação e Lembretes:</strong> Envio de notificações via WhatsApp ou portal sobre aprovação, recusa ou confirmação de agendamentos.</li>
                  <li><strong>Acesso a Resultados:</strong> Disponibilização segura de laudos e exames médicos vinculados exclusivamente ao seu cadastro.</li>
                  <li><strong>Sigilo e Segurança:</strong> Seus dados são armazenados em ambiente protegido com acesso restrito apenas às equipes de saúde autorizadas das unidades onde você solicitar atendimento, não sendo compartilhados para fins comerciais.</li>
                </ul>
                <p className="bg-blue-50 p-2.5 rounded-lg text-slate-700 border border-blue-100">
                  Você poderá solicitar a atualização ou revisão dos seus dados cadastrais a qualquer momento na aba <strong>"Meu Perfil"</strong> após acessar o sistema.
                </p>
              </div>

              <div className="flex gap-3 mt-5 pt-3 border-t border-slate-200">
                <button 
                  type="button" 
                  onClick={() => {
                    setFormCitizen({ ...formCitizen, lgpdAceite: false });
                    setModalLgpdOpen(false);
                  }} 
                  className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2.5 rounded-lg text-xs transition"
                >
                  Não Concordo
                </button>
                <button 
                  type="button" 
                  onClick={() => {
                    setFormCitizen({ ...formCitizen, lgpdAceite: true });
                    setModalLgpdOpen(false);
                  }} 
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-lg text-xs shadow transition flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" /> Li e Confirmo os Termos
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================
  // SISTEMA PRINCIPAL LOGADO
  // =========================================================
  return (
    <div className={`min-h-screen font-sans ${currentUser === 'citizen' ? 'bg-slate-50 text-slate-800' : 'bg-[#12161b] text-slate-100'}`}>
      
      <header className={`border-b ${currentUser === 'citizen' ? 'bg-[#0056b3] border-blue-700 text-white' : 'bg-[#1a1e24] border-slate-700 text-slate-200'}`}>
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <MedTechLogo isLarge={false} forceWhiteBg={currentUser === 'citizen'} />
            <span className="text-xs sm:text-sm opacity-90 border-l border-white/20 pl-3 hidden sm:inline">
              {currentUser === 'citizen' ? 'Portal do Cidadão - Barra Mansa' : `Posto Logado: ${loggedUserData?.unidade}`}
            </span>
          </div>

          <button onClick={handleLogout} className="bg-black/20 hover:bg-black/40 text-white px-3 py-1.5 rounded-md text-xs font-semibold">
            Sair
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        
        {/* ================= PORTAL DO CIDADÃO ================= */}
        {currentUser === 'citizen' && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            
            <div className="md:col-span-1 bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-2">
              <div className="pb-3 mb-2 border-b">
                <p className="text-xs text-slate-500">Paciente</p>
                <p className="text-sm font-bold text-slate-800">{loggedUserData?.nome}</p>
                <p className="text-[11px] text-slate-500">CPF: {formatarCPF(loggedUserData?.cpf)}</p>
              </div>

              <button onClick={() => setCurrentTab('solicitar')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'solicitar' ? 'bg-blue-50 text-[#0056b3] font-bold border-l-4 border-[#0056b3]' : 'text-slate-600'}`}>
                <Plus className="w-4 h-4" /> Solicitar Agendamento
              </button>
              <button onClick={() => setCurrentTab('fila')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'fila' ? 'bg-blue-50 text-[#0056b3] font-bold border-l-4 border-[#0056b3]' : 'text-slate-600'}`}>
                <Clock className="w-4 h-4" /> Status e Confirmação
              </button>
              <button onClick={() => setCurrentTab('exames')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'exames' ? 'bg-blue-50 text-[#0056b3] font-bold border-l-4 border-[#0056b3]' : 'text-slate-600'}`}>
                <FileText className="w-4 h-4" /> Meus Exames
              </button>
              <button onClick={() => setCurrentTab('chat')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'chat' ? 'bg-blue-50 text-[#0056b3] font-bold border-l-4 border-[#0056b3]' : 'text-slate-600'}`}>
                <MessageSquare className="w-4 h-4" /> Assistente IA / Chat
              </button>
              <button onClick={() => setCurrentTab('perfil')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'perfil' ? 'bg-blue-50 text-[#0056b3] font-bold border-l-4 border-[#0056b3]' : 'text-slate-600'}`}>
                <User className="w-4 h-4" /> Meu Perfil / Notificações
              </button>
            </div>

            <div className="md:col-span-3">
              {currentTab === 'solicitar' && (
                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <h2 className="text-xl font-bold mb-4 border-b pb-3">Agendar Consulta ou Exame</h2>
                  
                  <form onSubmit={handleSolicitarAgendamento} className="space-y-4">
                    <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-100">
                      <label className="block text-xs font-bold text-[#0056b3] mb-1 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4" /> Selecione o Posto / Unidade de Saúde Desejada ({dbPostos.length} unidades):
                      </label>
                      <select 
                        value={solicitacao.posto} 
                        onChange={e => setSolicitacao({...solicitacao, posto: e.target.value, gradeIdSelecionada: ''})} 
                        className="w-full border border-blue-300 rounded-lg p-2.5 text-sm font-semibold bg-white text-slate-800 outline-none"
                      >
                        {dbPostos.map((unidade, idx) => (
                          <option key={idx} value={unidade.nome}>{unidade.nome}</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Tipo de Atendimento</label>
                        <select value={solicitacao.tipo} onChange={e => setSolicitacao({...solicitacao, tipo: e.target.value, gradeIdSelecionada: ''})} className="w-full border rounded-lg p-2.5 text-sm">
                          <option value="Consulta">Consulta Médica</option>
                          <option value="Exame">Exame Laboratorial / Imagem</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Especialidade / Exame</label>
                        <select value={solicitacao.especialidade} onChange={e => setSolicitacao({...solicitacao, especialidade: e.target.value, gradeIdSelecionada: ''})} className="w-full border rounded-lg p-2.5 text-sm">
                          {(solicitacao.tipo === 'Consulta' ? ESPECIALIDADES_CONSULTA : TIPOS_EXAMES).map((item, idx) => (
                            <option key={idx} value={item}>{item}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="bg-slate-50 p-4 rounded-xl border">
                      <label className="block text-xs font-bold text-slate-700 mb-2">
                        Vagas liberadas para o posto [{solicitacao.posto}]:
                      </label>

                      {gradesDisponiveis.filter(g => g.posto === solicitacao.posto && g.categoria === solicitacao.tipo && g.especialidade === solicitacao.especialidade && g.vagas > 0).length === 0 ? (
                        <p className="text-xs text-slate-500 py-3 text-center">Nenhuma vaga disponibilizada por esta unidade para a especialidade selecionada no momento.</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {gradesDisponiveis.filter(g => g.posto === solicitacao.posto && g.categoria === solicitacao.tipo && g.especialidade === solicitacao.especialidade && g.vagas > 0).map(g => (
                            <label key={g.id} className={`p-3 rounded-lg border cursor-pointer flex justify-between items-center ${solicitacao.gradeIdSelecionada === String(g.id) ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-500' : 'bg-white'}`}>
                              <div className="flex items-center gap-2">
                                <input type="radio" name="gradeOption" value={g.id} checked={solicitacao.gradeIdSelecionada === String(g.id)} onChange={e => setSolicitacao({...solicitacao, gradeIdSelecionada: e.target.value})} />
                                <div>
                                  <p className="text-xs font-bold">{formatarDataBR(g.data)} às {g.horario}h</p>
                                  <p className="text-[11px] text-slate-500">{g.medico}</p>
                                </div>
                              </div>
                              <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">{g.vagas} vagas</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <button type="submit" disabled={!solicitacao.gradeIdSelecionada} className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold py-3 rounded-lg text-sm shadow">
                      CONFIRMAR AGENDAMENTO NA VAGA SELECIONADA
                    </button>
                  </form>
                </div>
              )}

              {currentTab === 'fila' && (
                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <div className="flex items-center justify-between mb-4 border-b pb-3">
                    <h2 className="text-xl font-bold">Status e Confirmação de Presença</h2>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => document.getElementById('carrossel-status-fila')?.scrollBy({ left: -340, behavior: 'smooth' })}
                        className="px-3 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-sm"
                        title="Anterior"
                      >
                        ◀
                      </button>
                      <button
                        type="button"
                        onClick={() => document.getElementById('carrossel-status-fila')?.scrollBy({ left: 340, behavior: 'smooth' })}
                        className="px-3 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-sm"
                        title="Próximo"
                      >
                        ▶
                      </button>
                    </div>
                  </div>
                  
                  <div
                    id="carrossel-status-fila"
                    className="flex gap-4 overflow-x-auto pb-3 scroll-smooth snap-x"
                    style={{ scrollbarWidth: 'thin' }}
                  >
                    {agendamentos.filter(a => a.cpf === loggedUserData?.cpf || a.cidadaoId === loggedUserData?.id).map(item => (
                      <div
                        key={item.id}
                        className="min-w-[310px] max-w-[310px] h-[230px] shrink-0 snap-start p-4 rounded-xl border bg-slate-50 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${item.status === 'Aprovado' ? 'bg-emerald-100 text-emerald-800' : item.status === 'Recusado' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                              {item.status}
                            </span>
                            <span className="text-xs text-slate-500 font-bold">{formatarDataBR(item.data)} às {item.horario}h</span>
                          </div>
                          
                          <h4 className="font-bold text-slate-800 text-base mt-1">{item.especialidade}</h4>
                          <p className="text-xs text-slate-600 font-medium">Unidade: {item.posto}</p>

                          {item.status === 'Recusado' && (
                            <p className="text-[11px] text-rose-700 mt-2 bg-rose-50 p-1.5 rounded border border-rose-200 line-clamp-2">
                              <strong>Motivo:</strong> {item.motivoRecusado}
                            </p>
                          )}
                        </div>

                        {item.status === 'Aprovado' && (
                          <div className="bg-white p-2.5 rounded-lg border border-slate-200 flex flex-col gap-1.5 shrink-0">
                            <p className="text-[11px] font-bold text-slate-700 text-center">Confirmar presença (1 dia antes)?</p>
                            
                            {item.confirmacaoCidadao === 'confirmado' ? (
                              <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded text-center flex items-center justify-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Presença Confirmada
                              </span>
                            ) : item.confirmacaoCidadao === 'desistiu' ? (
                              <span className="bg-rose-100 text-rose-800 text-xs font-bold px-3 py-1 rounded text-center">
                                Cancelado pelo Cidadão
                              </span>
                            ) : (
                              <div className="flex gap-2 justify-center">
                                <button onClick={() => handleConfirmarPresencaCidadao(item.id)} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3 py-1.5 rounded font-bold transition">
                                  SIM, VOU
                                </button>
                                <button onClick={() => handleOpenModalDesistencia(item.id)} className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-3 py-1.5 rounded font-bold transition">
                                  NÃO PODEREI IR
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {currentTab === 'exames' && (() => {
                const limparCpf = (v) => String(v || '').replace(/\D/g, '');
                const meusExames = exames.filter(
                  e => (e.cpf && limparCpf(e.cpf) === limparCpf(loggedUserData?.cpf)) ||
                       (e.cidadaoId && String(e.cidadaoId) === String(loggedUserData?.id))
                );
                return (
                  <div className="bg-white rounded-xl shadow-sm border p-6">
                    <h2 className="text-xl font-bold mb-4 border-b pb-3">Laudos Disponíveis</h2>
                    <div className="max-h-[380px] overflow-y-auto pr-2 space-y-2">
                      {meusExames.length === 0 ? (
                        <p className="text-xs text-slate-500 text-center py-6">Nenhum laudo disponível no momento.</p>
                      ) : (
                        meusExames.map(ex => (
                          <div key={ex.id} className="flex justify-between items-center p-4 bg-slate-50 rounded-lg border">
                            <div>
                              <h4 className="font-bold text-sm">{ex.exame}</h4>
                              <p className="text-xs text-slate-500">{ex.local} • {formatarDataBR(ex.data)}</p>
                            </div>
                            <button onClick={() => alert('Download iniciado!')} className="bg-[#0056b3] text-white px-3 py-1.5 rounded-lg text-xs flex items-center gap-1">
                              <Download className="w-4 h-4" /> Baixar PDF
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })()}

              {currentTab === 'chat' && (
                <div className="bg-white rounded-xl shadow-sm border flex flex-col h-[520px]">
                  <div className="p-4 border-b bg-blue-50/50 flex justify-between items-center">
                    <h3 className="font-bold text-blue-900 text-sm flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#0056b3]" /> Orientação IA e Chat da Unidade
                    </h3>
                    <button onClick={handleSolicitarAtendimentoHumano} className="bg-amber-500 hover:bg-amber-600 text-white text-xs px-3 py-1.5 rounded-lg font-bold shadow">
                      Falar com o Posto ({solicitacao.posto})
                    </button>
                  </div>

                  <div className="bg-slate-100 p-2.5 border-b flex flex-wrap gap-2 text-xs">
                    <button onClick={() => handleOpcaoIA(1, 'Como agendar?')} className="bg-white border rounded-lg px-2.5 py-1 text-slate-700 font-medium">📅 Agendamentos</button>
                    <button onClick={() => handleOpcaoIA(2, 'Onde ver laudos?')} className="bg-white border rounded-lg px-2.5 py-1 text-slate-700 font-medium">📄 Laudos/Exames</button>
                    <button onClick={() => handleOpcaoIA(3, 'Horário UBS')} className="bg-white border rounded-lg px-2.5 py-1 text-slate-700 font-medium">🕒 Horários UBS</button>
                    <button onClick={() => handleOpcaoIA(4, 'Documentos')} className="bg-white border rounded-lg px-2.5 py-1 text-slate-700 font-medium">🪪 Documentos</button>
                  </div>

                  <div className="flex-1 p-4 overflow-y-auto space-y-3 text-sm max-h-[360px]">
                    {mensagensChat.filter(m => m.cpf === loggedUserData?.cpf).map(m => (
                      <div key={m.id} className={`flex ${m.remetente === loggedUserData?.nome ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] p-3 rounded-xl ${m.remetente === loggedUserData?.nome ? 'bg-[#0056b3] text-white' : 'bg-slate-100 text-slate-800'}`}>
                          <p className="text-[10px] font-bold opacity-75">{m.remetente} • {m.dataHora}</p>
                          <p className="mt-1">{m.texto}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={(e) => { e.preventDefault(); if (chatInput.trim()) handleOpcaoIA(0, chatInput); setChatInput(''); }} className="p-3 border-t flex gap-2">
                    <input type="text" placeholder="Digite sua dúvida..." value={chatInput} onChange={e => setChatInput(e.target.value)} className="flex-1 border rounded-lg px-3 py-2 text-sm outline-none" />
                    <button type="submit" className="bg-[#0056b3] text-white px-4 py-2 rounded-lg text-sm font-medium"><Send className="w-4 h-4" /></button>
                  </form>
                </div>
              )}

              {currentTab === 'perfil' && (
                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <h2 className="text-xl font-bold text-slate-800 mb-4 border-b pb-3">Meu Perfil e Notificações</h2>
                  
                  <form onSubmit={handleUpdatePerfil} className="space-y-4 max-w-xl">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Nome Completo</label>
                      <input type="text" value={loggedUserData?.nome || ''} onChange={e => setLoggedUserData({...loggedUserData, nome: e.target.value})} className="w-full border rounded-lg p-2.5 text-sm text-slate-800" required />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">CPF (Fixo)</label>
                        <input type="text" value={formatarCPF(loggedUserData?.cpf || '')} disabled className="w-full bg-slate-100 border rounded-lg p-2.5 text-sm text-slate-500 cursor-not-allowed" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Cartão SUS (Fixo)</label>
                        <input type="text" value={loggedUserData?.cartaoSus || ''} disabled className="w-full bg-slate-100 border rounded-lg p-2.5 text-sm text-slate-500 cursor-not-allowed" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">E-mail Cadastrado</label>
                      <input type="email" value={loggedUserData?.email || ''} onChange={e => setLoggedUserData({...loggedUserData, email: e.target.value})} className="w-full border rounded-lg p-2.5 text-sm text-slate-800" required />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">WhatsApp (DDD + Número)</label>
                      <input type="text" value={loggedUserData?.telefone || ''} onChange={e => setLoggedUserData({...loggedUserData, telefone: e.target.value})} className="w-full border rounded-lg p-2.5 text-sm text-slate-800" required />
                    </div>

                    <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-lg text-sm transition shadow flex items-center justify-center gap-2">
                      <Save className="w-4 h-4" /> SALVAR DADOS DO PERFIL
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= PORTAL DO POSTO DE SAÚDE ================= */}
        {currentUser === 'admin' && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            
            <div className="md:col-span-1 bg-[#1a1e24] rounded-xl border border-slate-800 p-4 space-y-2">
              <div className="pb-3 mb-2 border-b border-slate-700">
                <p className="text-xs text-slate-400">Unidade Exclusiva</p>
                <p className="text-sm font-bold text-emerald-400">{loggedUserData?.unidade}</p>
              </div>

              <button onClick={() => setCurrentTab('fila_admin')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'fila_admin' ? 'bg-slate-800 text-emerald-400 font-bold border-l-4 border-emerald-500' : 'text-slate-400'}`}>
                <CheckCircle className="w-4 h-4" /> Solicitações da Unidade
              </button>
              <button onClick={() => setCurrentTab('grade')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'grade' ? 'bg-slate-800 text-emerald-400 font-bold border-l-4 border-emerald-500' : 'text-slate-400'}`}>
                <Calendar className="w-4 h-4" /> Abertura de Grade
              </button>
              <button onClick={() => setCurrentTab('agenda_google')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'agenda_google' ? 'bg-slate-800 text-emerald-400 font-bold border-l-4 border-emerald-500' : 'text-slate-400'}`}>
                <CalendarDays className="w-4 h-4" /> Agenda Diária da Unidade
              </button>
              <button onClick={() => setCurrentTab('upload')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${currentTab === 'upload' ? 'bg-slate-800 text-emerald-400 font-bold border-l-4 border-emerald-500' : 'text-slate-400'}`}>
                <Upload className="w-4 h-4" /> Upload de Exames (PDF)
              </button>
              <button onClick={() => setCurrentTab('chat_admin')} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 relative ${currentTab === 'chat_admin' ? 'bg-slate-800 text-emerald-400 font-bold border-l-4 border-emerald-500' : 'text-slate-400'}`}>
                <MessageSquare className="w-4 h-4" /> Atendimento Humano
              </button>
            </div>

            <div className="md:col-span-3">
              
              {currentTab === 'fila_admin' && (
                <div className="bg-[#1a1e24] rounded-xl border border-slate-800 p-6">
                  <h2 className="text-xl font-bold text-slate-100 mb-4 border-b border-slate-700 pb-3">
                    Solicitações Recebidas ({loggedUserData?.unidade})
                  </h2>
                  
                  {solicitacoesDoPosto.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">Nenhuma solicitação direcionada para esta unidade de saúde.</p>
                  ) : (
                    <div className="max-h-[450px] overflow-y-auto overflow-x-auto rounded-lg border border-slate-800 pr-1">
                      <table className="w-full text-left text-sm text-slate-300">
                        <thead className="sticky top-0 bg-slate-800 z-10">
                          <tr className="border-b border-slate-700 text-xs">
                            <th className="p-3">Paciente</th>
                            <th className="p-3">Especialidade</th>
                            <th className="p-3">Data/Hora</th>
                            <th className="p-3">Confirmação</th>
                            <th className="p-3 text-center">Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {solicitacoesDoPosto.map(item => (
                            <tr key={item.id}>
                              <td className="p-3 font-bold">{item.cidadao}</td>
                              <td className="p-3">{item.especialidade}</td>
                              <td className="p-3 text-xs text-emerald-400">{formatarDataBR(item.data)} às {item.horario}h</td>
                              <td className="p-3">
                                {item.confirmacaoCidadao === 'confirmado' ? (
                                  <span className="bg-emerald-950 text-emerald-400 text-xs px-2 py-0.5 rounded border border-emerald-800 font-bold">Confirmou Presença</span>
                                ) : item.confirmacaoCidadao === 'desistiu' ? (
                                  <span className="bg-rose-950 text-rose-400 text-xs px-2 py-0.5 rounded border border-rose-800 font-bold">Desistiu</span>
                                ) : (
                                  <span className="text-slate-500 text-xs">Aguardando</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {item.status === 'Pendente' ? (
                                  <div className="flex gap-1 justify-center">
                                    <button onClick={() => handleAprovarSolicitacao(item)} className="bg-emerald-600 text-white px-2.5 py-1 rounded text-xs font-bold">Aprovar</button>
                                    <button onClick={() => handleOpenModalRecusa(item.id)} className="bg-rose-600 text-white px-2.5 py-1 rounded text-xs font-bold">Recusar</button>
                                  </div>
                                ) : item.status === 'Aprovado' ? (
                                  <button onClick={() => handleOpenModalRecusa(item.id)} className="bg-amber-600 text-white px-2.5 py-1 rounded text-xs font-bold">Alterar p/ Recusado</button>
                                ) : (
                                  <button onClick={() => handleAprovarSolicitacao(item)} className="bg-emerald-600 text-white px-2.5 py-1 rounded text-xs font-bold">Re-Aprovar</button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {currentTab === 'grade' && (
                <div className="bg-[#1a1e24] rounded-xl border border-slate-800 p-6 space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-slate-100 mb-4 border-b border-slate-700 pb-3">Disponibilizar Vagas ({loggedUserData?.unidade})</h2>
                    <form onSubmit={handlePublicarGrade} className="space-y-4 max-w-xl">
                      <select value={novaGrade.categoria} onChange={e => setNovaGrade({...novaGrade, categoria: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100">
                        <option value="Consulta">Consulta Médica</option>
                        <option value="Exame">Exame Laboratorial / Imagem</option>
                      </select>
                      <select value={novaGrade.especialidade} onChange={e => setNovaGrade({...novaGrade, especialidade: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100">
                        {(novaGrade.categoria === 'Consulta' ? ESPECIALIDADES_CONSULTA : TIPOS_EXAMES).map((item, idx) => (
                          <option key={idx} value={item}>{item}</option>
                        ))}
                      </select>
                      <input type="text" placeholder="Médico / Profissional Responsável" value={novaGrade.medico} onChange={e => setNovaGrade({...novaGrade, medico: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100" required />
                      <div className="grid grid-cols-3 gap-2">
                        <input type="date" value={novaGrade.data} onChange={e => setNovaGrade({...novaGrade, data: e.target.value})} className="bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-slate-100" required />
                        <input type="time" value={novaGrade.horario} onChange={e => setNovaGrade({...novaGrade, horario: e.target.value})} className="bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-slate-100" required />
                        <input type="number" placeholder="Qtde Vagas" value={novaGrade.vagas} onChange={e => setNovaGrade({...novaGrade, vagas: parseInt(e.target.value)})} className="bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-slate-100" required />
                      </div>
                      <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-lg text-sm">PUBLICAR GRADE NO BANCO</button>
                    </form>
                  </div>

                  <div className="border-t border-slate-800 pt-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
                        <Filter className="w-4 h-4 text-emerald-400" /> Grades desta Unidade ({gradesDoPostoFiltradas.length})
                      </h3>

                      <div className="flex flex-wrap items-center gap-2">
                        <select value={filtroGradeEspecialidade} onChange={e => setFiltroGradeEspecialidade(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg p-1.5">
                          <option value="">Todas Especialidades</option>
                          {[...ESPECIALIDADES_CONSULTA, ...TIPOS_EXAMES].map((e, idx) => (
                            <option key={idx} value={e}>{e}</option>
                          ))}
                        </select>
                        <input type="text" placeholder="Filtrar Médico..." value={filtroGradeMedico} onChange={e => setFiltroGradeMedico(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg p-1.5 w-32" />
                        <input type="date" value={filtroGradeData} onChange={e => setFiltroGradeData(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg p-1.5" />
                      </div>
                    </div>

                    {gradesDoPostoFiltradas.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">Nenhuma grade cadastrada para {loggedUserData?.unidade}.</p>
                    ) : (
                      <div className="max-h-[340px] overflow-y-auto overflow-x-auto pr-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-[520px]">
                          {gradesDoPostoFiltradas.map(g => (
                            <div key={g.id} className="bg-slate-900/90 border border-slate-700 p-3.5 rounded-xl flex justify-between items-center">
                              <div className="space-y-0.5">
                                <p className="text-xs font-bold text-emerald-400">{g.especialidade} ({g.categoria})</p>
                                <p className="text-xs text-slate-100 font-semibold">{formatarDataBR(g.data)} às {g.horario}h</p>
                                <p className="text-[11px] text-slate-400">{g.medico}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold px-2 py-1 rounded-full">
                                  {g.vagas} vagas
                                </span>
                                <button onClick={() => handleExcluirGrade(g.id)} className="text-rose-400 hover:text-rose-300 p-1">
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {currentTab === 'agenda_google' && (
                <div className="bg-[#1a1e24] rounded-xl border border-slate-800 p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 border-b border-slate-700 pb-3">
                    <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                      <CalendarDays className="w-5 h-5 text-emerald-400" /> Agenda da Unidade ({loggedUserData?.unidade})
                    </h2>
                    <div className="flex items-center gap-2 bg-slate-900 p-2 rounded-lg border border-slate-700">
                      <Search className="w-4 h-4 text-slate-400" />
                      <input type="date" value={filtroDataAgenda} onChange={e => setFiltroDataAgenda(e.target.value)} className="bg-slate-800 text-white text-xs p-1 rounded border border-slate-600" />
                      <button onClick={() => setFiltroDataAgenda('')} className="bg-slate-700 text-white text-xs px-2 py-1 rounded font-bold">Todos</button>
                    </div>
                  </div>

                  <div className="max-h-[450px] overflow-y-auto pr-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {solicitacoesDoPosto
                      .filter(a => {
                        if (a.status !== 'Aprovado') return false;
                        if (!filtroDataAgenda) return true;
                        const dataItemBR = formatarDataBR(a.data);
                        const dataFiltroBR = formatarDataBR(filtroDataAgenda);
                        return dataItemBR === dataFiltroBR || String(a.data || '').includes(filtroDataAgenda);
                      })
                      .map(item => (
                        <div key={item.id} className="p-4 rounded-xl border-l-4 border-emerald-500 bg-emerald-950/30">
                          <span className="text-xs font-mono text-slate-300 font-bold">{formatarDataBR(item.data)} às {item.horario}h</span>
                          <h4 className="font-bold text-slate-100 text-base mt-1">{item.cidadao}</h4>
                          <p className="text-xs text-slate-300">{item.especialidade}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {currentTab === 'upload' && (() => {
                const limparCpf = (v) => String(v || '').replace(/\D/g, '');
                const cpfUploadValido = isCpfValido(novoLaudo.cpf);
                const pacienteUpload = cpfUploadValido
                  ? dbCidadaos.find(c => limparCpf(c.cpf) === limparCpf(novoLaudo.cpf))
                  : null;

                const historicoExamesUnidade = exames
                  .filter(ex => !ex.local || ex.local === loggedUserData?.unidade)
                  .map(ex => {
                    const cid = dbCidadaos.find(
                      c => (ex.cidadaoId && String(c.id) === String(ex.cidadaoId)) ||
                           (ex.cpf && limparCpf(c.cpf) === limparCpf(ex.cpf))
                    );
                    const cpfBruto = ex.cpf || cid?.cpf || '';
                    return {
                      ...ex,
                      cpfExibicao: cpfBruto ? formatarCPF(cpfBruto) : 'Não informado',
                      nomePaciente: cid?.nome || 'Paciente não localizado no cadastro'
                    };
                  })
                  .filter(ex => {
                    if (filtroExameCpf) {
                      const filtroDigits = limparCpf(filtroExameCpf);
                      const itemDigits = limparCpf(ex.cpfExibicao);
                      if (filtroDigits && !itemDigits.includes(filtroDigits)) return false;
                      if (!filtroDigits && !ex.cpfExibicao.toLowerCase().includes(filtroExameCpf.toLowerCase())) return false;
                    }
                    if (filtroExameTipo && ex.exame !== filtroExameTipo) {
                      return false;
                    }
                    return true;
                  });

                return (
                  <div className="bg-[#1a1e24] rounded-xl border border-slate-800 p-4 sm:p-6 flex flex-col max-h-[calc(100vh-115px)] overflow-y-auto space-y-5">
                    <div className="shrink-0">
                      <h2 className="text-lg sm:text-xl font-bold text-slate-100 mb-3 border-b border-slate-700 pb-2.5">
                        Upload de Laudo ({loggedUserData?.unidade})
                      </h2>
                      <form onSubmit={handleUploadLaudo} className="space-y-3 max-w-xl">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs text-slate-400 font-semibold">CPF do Paciente</label>
                            {novoLaudo.cpf.length > 0 && (
                              <span className={`text-[10px] font-bold ${cpfUploadValido ? 'text-emerald-400' : 'text-amber-400'}`}>
                                {limparCpf(novoLaudo.cpf).length}/11 dígitos
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={14}
                            placeholder="000.000.000-00"
                            value={novoLaudo.cpf}
                            onChange={e => setNovoLaudo({ ...novoLaudo, cpf: formatarCPF(e.target.value) })}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100 outline-none"
                            required
                          />
                          {cpfUploadValido && (
                            <p className={`text-xs mt-1 font-medium ${pacienteUpload ? 'text-emerald-400' : 'text-amber-400'}`}>
                              Paciente: {pacienteUpload?.nome || 'CPF não encontrado na base'}
                            </p>
                          )}
                        </div>

                        <select
                          value={novoLaudo.tipoExame}
                          onChange={e => setNovoLaudo({ ...novoLaudo, tipoExame: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100"
                        >
                          {TIPOS_EXAMES.map((e, idx) => (
                            <option key={idx} value={e}>{e}</option>
                          ))}
                        </select>

                        <div className="border-2 border-dashed border-slate-700 rounded-lg p-4 text-center bg-slate-900/50">
                          <input
                            type="file"
                            accept=".pdf"
                            id="fileLaudo"
                            onChange={e => setNovoLaudo({ ...novoLaudo, arquivoAnexado: e.target.files[0] })}
                            className="hidden"
                          />
                          <label htmlFor="fileLaudo" className="cursor-pointer flex flex-col items-center">
                            <Paperclip className="w-6 h-6 text-emerald-400 mb-1.5" />
                            <span className="text-xs text-slate-300 font-bold">
                              {novoLaudo.arquivoAnexado
                                ? `PDF Anexado: ${novoLaudo.arquivoAnexado.name}`
                                : 'Clique para Anexar o PDF do Exame'}
                            </span>
                          </label>
                        </div>

                        <button 
                          type="submit" 
                          disabled={!cpfUploadValido || !novoLaudo.arquivoAnexado}
                          className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-bold py-2.5 rounded-lg text-sm transition"
                        >
                          ENVIAR EXAME
                        </button>
                      </form>
                    </div>

                    {/* HISTÓRICO DE LAUDOS ANEXADOS */}
                    <div className="border-t border-slate-800 pt-4 flex flex-col flex-1 min-h-[220px] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
                        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-emerald-400" /> Histórico de Laudos Anexados ({historicoExamesUnidade.length})
                        </h3>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={14}
                            placeholder="Buscar por CPF..."
                            value={filtroExameCpf}
                            onChange={e => setFiltroExameCpf(formatarCPF(e.target.value))}
                            className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg p-1.5 w-36 outline-none"
                          />
                          <select
                            value={filtroExameTipo}
                            onChange={e => setFiltroExameTipo(e.target.value)}
                            className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg p-1.5 outline-none"
                          >
                            <option value="">Todos os Exames</option>
                            {TIPOS_EXAMES.map((tipo, idx) => (
                              <option key={idx} value={tipo}>{tipo}</option>
                            ))}
                          </select>
                          {(filtroExameCpf || filtroExameTipo) && (
                            <button
                              type="button"
                              onClick={() => { setFiltroExameCpf(''); setFiltroExameTipo(''); }}
                              className="bg-slate-700 hover:bg-slate-600 text-white text-xs px-2.5 py-1.5 rounded-lg font-bold"
                            >
                              Limpar
                            </button>
                          )}
                        </div>
                      </div>

                      {historicoExamesUnidade.length === 0 ? (
                        <p className="text-xs text-slate-500 text-center py-6">
                          Nenhum laudo encontrado para os filtros selecionados.
                        </p>
                      ) : (
                        <div className="flex-1 max-h-[240px] overflow-y-auto overflow-x-auto rounded-lg border border-slate-800 pr-1">
                          <table className="w-full text-left text-xs sm:text-sm text-slate-300 min-w-[560px]">
                            <thead className="sticky top-0 bg-slate-800 z-10">
                              <tr className="border-b border-slate-700 text-xs">
                                <th className="p-3">Paciente</th>
                                <th className="p-3">CPF</th>
                                <th className="p-3">Tipo de Exame</th>
                                <th className="p-3">Data</th>
                                <th className="p-3">Arquivo</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {historicoExamesUnidade.map(ex => (
                                <tr key={ex.id} className="hover:bg-slate-900/50">
                                  <td className="p-3 font-bold text-slate-100">{ex.nomePaciente}</td>
                                  <td className="p-3 font-mono text-xs text-slate-400">{ex.cpfExibicao}</td>
                                  <td className="p-3 text-emerald-400 font-medium">{ex.exame}</td>
                                  <td className="p-3 text-xs text-slate-400">{formatarDataBR(ex.data)}</td>
                                  <td className="p-3 text-xs text-slate-300 truncate max-w-[160px]" title={ex.arquivo}>
                                    {ex.arquivo || 'laudo.pdf'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {currentTab === 'chat_admin' && (
                <div className="bg-[#1a1e24] border border-slate-800 rounded-xl p-4">
                  <h2 className="text-lg font-bold text-slate-100 mb-3 pb-2 border-b border-slate-800">
                    Atendimento Humano ({loggedUserData?.unidade})
                  </h2>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[480px] min-h-0">
                    <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-xl p-3 overflow-y-auto max-h-[160px] lg:max-h-full space-y-2">
                      <h4 className="text-xs font-bold text-slate-400 uppercase mb-2 sticky top-0 bg-slate-900 py-1">
                        Fila de Pacientes ({pacientesComAtendimentoHumanoDoPosto.length})
                      </h4>
                      {pacientesComAtendimentoHumanoDoPosto.length === 0 ? (
                        <p className="text-xs text-slate-500 text-center py-4">Nenhum paciente na fila desta unidade.</p>
                      ) : (
                        pacientesComAtendimentoHumanoDoPosto.map(cidadao => (
                          <div 
                            key={cidadao.cpf}
                            onClick={() => setUsuarioChatSelecionadoPosto(cidadao.cpf)}
                            className={`p-2.5 rounded-lg cursor-pointer border transition ${usuarioChatSelecionadoPosto === cidadao.cpf ? 'bg-slate-800 border-emerald-500' : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'}`}
                          >
                            <p className="text-xs font-bold text-slate-100 truncate">{cidadao.nome}</p>
                            <p className="text-[10px] text-slate-400">{formatarCPF(cidadao.cpf)}</p>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="lg:col-span-2 bg-slate-950/60 border border-slate-800 rounded-xl flex flex-col min-h-0 overflow-hidden">
                      <div className="p-3 border-b border-slate-800 bg-slate-900 shrink-0">
                        <p className="text-xs font-bold text-emerald-400 truncate">
                          Atendendo: {pacientesComAtendimentoHumanoDoPosto.find(c => c.cpf === usuarioChatSelecionadoPosto)?.nome || 'Selecione um paciente'}
                        </p>
                      </div>

                      <div className="flex-1 p-4 overflow-y-auto space-y-3 text-sm min-h-0">
                        {mensagensChat
                          .filter(m => m.cpf === usuarioChatSelecionadoPosto && m.postoDestino === loggedUserData?.unidade)
                          .map(m => (
                            <div key={m.id} className={`flex ${m.remetente.includes('Equipe') ? 'justify-end' : 'justify-start'}`}>
                              <div className={`max-w-[85%] p-3 rounded-xl break-words ${m.remetente.includes('Equipe') ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-100'}`}>
                                <p className="text-[10px] font-bold opacity-75">{m.remetente} • {m.dataHora}</p>
                                <p className="mt-1 text-xs sm:text-sm">{m.texto}</p>
                              </div>
                            </div>
                          ))}
                      </div>

                      <form onSubmit={handleSendChatPosto} className="p-3 border-t border-slate-800 bg-slate-900 flex gap-2 shrink-0">
                        <input 
                          type="text" 
                          placeholder="Digite sua resposta..." 
                          value={chatInput} 
                          onChange={e => setChatInput(e.target.value)} 
                          className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 outline-none" 
                        />
                        <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm shrink-0">
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAIS DO SISTEMA LOGADO */}
      {modalWppAutoOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-xl p-5 text-slate-100 shadow-2xl">
            <h3 className="font-bold text-emerald-400 text-base mb-2 flex items-center gap-2">
              <Phone className="w-5 h-5" /> Enviado com sucesso!
            </h3>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap font-mono mb-4">
              {mensagemWppAuto}
            </div>
            <div className="flex gap-2">
              {urlWppAuto && (
                <a href={urlWppAuto} target="_blank" rel="noopener noreferrer" className="flex-1 bg-emerald-600 text-white py-2 rounded-lg text-xs font-bold text-center">
                  Abrir WhatsApp
                </a>
              )}
              <button onClick={() => setModalWppAutoOpen(false)} className="flex-1 bg-slate-700 text-white py-2 rounded-lg text-xs font-bold">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {modalRecusaOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-xl p-5 text-slate-100">
            <h3 className="font-bold text-rose-400 text-base mb-2">Motivo do Indeferimento</h3>
            <form onSubmit={handleConfirmarRecusa} className="space-y-4">
              <textarea rows="3" placeholder="Ex: Equipamento em manutenção..." value={textoMotivoRecusa} onChange={e => setTextoMotivoRecusa(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100 outline-none" required />
              <div className="flex gap-2">
                <button type="button" onClick={() => setModalRecusaOpen(false)} className="bg-slate-800 text-slate-300 py-2 px-4 rounded-lg text-xs font-bold flex-1">Cancelar</button>
                <button type="submit" className="bg-rose-600 text-white py-2 px-4 rounded-lg text-xs font-bold flex-1">Confirmar Recusa</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalDesistenciaOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-xl p-5 text-slate-800">
            <h3 className="font-bold text-slate-800 text-base mb-2">Motivo do Cancelamento</h3>
            <form onSubmit={handleSalvarDesistencia} className="space-y-4">
              <textarea rows="3" placeholder="Ex: Imprevisto de trabalho..." value={textoDesistencia} onChange={e => setTextoDesistencia(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2.5 text-sm outline-none" required />
              <div className="flex gap-2">
                <button type="button" onClick={() => setModalDesistenciaOpen(false)} className="bg-slate-200 text-slate-700 py-2 px-4 rounded-lg text-xs font-bold flex-1">Cancelar</button>
                <button type="submit" className="bg-rose-600 text-white py-2 px-4 rounded-lg text-xs font-bold flex-1">Enviar Cancelamento</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
