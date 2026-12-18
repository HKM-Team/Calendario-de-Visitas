# Convivência — Calendário de Visitas e Guarda Compartilhada

> 🇧🇷 [Português](#-português) · 🇺🇸 [English](#-english)

---

## 🇧🇷 Português

Aplicativo web privado criado para organizar a **guarda compartilhada** e o **calendário de visitas**, com cálculo automático dos dias e horas de convivência, separação clara em **Dia** e **Noite**, controle de horários exatos de retirada e entrega (**pegar** e **deixar**) e sincronização em tempo real entre dispositivos via **Firebase**.

### Principais Funcionalidades

- **Calendário Mensal com Divisão Dia e Noite:** Cada dia exibe separadamente quem fica no período diurno (**Dia**) e no período noturno (**Noite**), além dos horários exatos de retirada (`Pegar`) e entrega (`Deixar`), como pegar domingo à noite às `20:00` e deixar segunda de manhã às `07:00`.
- **Cálculo Automático de Convivência:** Soma automaticamente horas, dias equivalentes, quantidade de turnos de Dia, noites/pernoites e percentual de equilíbrio entre Pai e Mãe (visão mensal e anual).
- **Recálculo e Propagação Automática:** Ao alterar qualquer data, é possível escolher entre:
  - **Ajustar este dia / pernoite:** Atualiza os horários exatos e, opcionalmente, aplica continuidade automática na madrugada/manhã do dia seguinte.
  - **Recalcular ciclo daqui em diante:** Desloca toda a sequência futura do calendário automaticamente a partir da data alterada.
  - **Trocar com outro dia:** Faz troca compensatória entre duas datas preservando o equilíbrio mensal.
- **Regras Recorrentes Personalizáveis:** Modelos prontos (Fins de Semana Alternados + Pernoites, Semana Alternada 7x7, Esquema 2-2-3 e Rotina Semanal Personalizada) com ajuste livre por dia da semana e horário.
- **Agenda de Retiradas e Entregas:** Lista cronológica de todas as trocas do mês com filtros por **Pegar**, **Deixar**, **Dia** e **Noite**.
- **Acesso Privado e Seguro:** Porta de entrada com login exclusivo para **Hindley (Pai)** e **Laine (Mãe)** via **Firebase Authentication**, sem botão de cadastro público, sem senhas no código-fonte e protegido por **Firestore Security Rules** restritas aos 2 UIDs autorizados.

### Tecnologias Utilizadas

- **Front-end:** React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Autenticação & Banco de Dados:** Firebase Authentication e Cloud Firestore (sincronização em tempo real)
- **Publicação:** Preparado para hospedagem estática no **GitHub Pages** com caminhos relativos (`base: './'`)

### Como Rodar Localmente

```bash
# Instalar dependências
npm install

# Iniciar servidor de desenvolvimento
npm run dev

# Gerar build de produção (pasta dist/)
npm run build
```

### Configuração de Segurança no Firebase

1. No **Console do Firebase**, ative **Authentication → Sign-in method → E-mail/senha**.
2. Em **Authentication → Users**, cadastre manualmente os dois usuários autorizados com suas respectivas senhas:
   - `hindley@convivencia.app`
   - `laine@convivencia.app`
3. Em **Firestore Database → Rules**, publique o arquivo `firestore.rules` substituindo `'SEU_UID_AQUI'` e `'UID_DA_SUA_FILHA_AQUI'` pelos dois UIDs gerados.
4. Ao publicar no **GitHub Pages**, adicione seu domínio (`seu-usuario.github.io`) em **Authentication → Settings → Authorized domains**.

---

## 🇺🇸 English

Private web application built to organize **shared custody** and a **visitation calendar**, featuring automatic parenting time calculations (hours, equivalent days, and percentages), clear **Day / Night** splits, exact pickup and drop-off schedules, and real-time multi-device sync powered by **Firebase**.

### Key Features

- **Monthly Calendar with Day & Night Split:** Every calendar day clearly displays daytime (**Dia**) and nighttime (**Noite**) custody alongside exact pickup (`Pegar`) and drop-off (`Deixar`) timestamps (for example, Sunday night pickup at `20:00` and Monday morning drop-off at `07:00`).
- **Automatic Coexistence Calculation:** Automatically computes total hours, equivalent days, daytime shifts, overnight stays, and parent split percentages across both monthly and annual views.
- **Automatic Recalculation & Propagation:** Whenever you edit a date, you can choose how it affects the rest of the calendar:
  - **Custom Day / Overnight:** Set exact handover times with automatic overnight continuity into the next morning.
  - **Shift Cycle Forward:** Automatically shifts and recalculates all subsequent days in the recurring rotation from that date onward.
  - **Compensatory Swap:** Exchanges custody between two dates while preserving monthly balance.
- **Customizable Recurring Rules:** Built-in templates (Alternating Weekends + Overnights, Alternating Weeks 7x7, 2-2-3 Schedule, and Custom Weekly Routine) with per-day Day/Night and handover time controls.
- **Handovers Agenda:** Chronological schedule of pickups and drop-offs with quick filters for Pickup, Drop-off, Day, and Night.
- **Private & Secure by Default:** Entry gate restricted to **Hindley (Father)** and **Laine (Mother)** via **Firebase Authentication** with no public sign-up flow, no hardcoded passwords in the public repository, and **Firestore Security Rules** locked to an explicit 2-UID allowlist.

### Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Auth & Database:** Firebase Authentication & Cloud Firestore (real-time sync)
- **Hosting:** Ready for **GitHub Pages** subdirectory deployment using relative asset paths (`base: './'`)

### Running Locally

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build production bundle (dist/)
npm run build
```

### Firebase Security Setup

1. In the **Firebase Console**, enable **Authentication → Sign-in method → Email/Password**.
2. Under **Authentication → Users**, manually create the two family accounts with your chosen passwords:
   - `hindley@convivencia.app`
   - `laine@convivencia.app`
3. Under **Firestore Database → Rules**, publish `firestore.rules` after replacing `'SEU_UID_AQUI'` and `'UID_DA_SUA_FILHA_AQUI'` with the two generated UIDs.
4. When deploying to **GitHub Pages**, add your domain (`your-username.github.io`) under **Authentication → Settings → Authorized domains**.
