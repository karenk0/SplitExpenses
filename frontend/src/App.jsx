import { useEffect, useState } from 'react'
import './styles.css'

// The browser talks to Nginx (/api); Nginx forwards requests to ASP.NET Core.
// The private group session is an HttpOnly cookie, never saved in localStorage.
async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.method && options.method !== 'GET' ? { 'X-Split-Expenses-Request': '1' } : {}),
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.message || (response.status === 429 ? 'Շատ փորձեր եղան։ Կրկին փորձիր մեկ րոպեից։' : 'Գործողությունը չհաջողվեց։'))
    error.status = response.status
    throw error
  }
  return data
}

const glyphs = {
  logo: <><path d="M4 16.5 11 4l4.5 8L20 6"/><path d="m15 6 5 0 0 5"/><path d="M4 21h16"/></>,
  arrow: <><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>,
  back: <><path d="M19 12H5"/><path d="m11 18-6-6 6-6"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  wallet: <><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18M16 15h2"/></>,
  receipt: <><path d="M4 3h16v18l-4-2-4 2-4-2-4 2V3Z"/><path d="M8 8h8M8 12h8"/></>,
  shield: <><path d="m12 22 0 0c7-3 9-7 9-13V5l-9-3-9 3v4c0 6 2 10 9 13Z"/><path d="m9 12 2 2 4-4"/></>,
  key: <><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9 2 2-3 3 2 2-3 3-2-2-2 2"/></>,
  spark: <><path d="m12 3 1.9 6.1L20 11l-6.1 1.9L12 19l-1.9-6.1L4 11l6.1-1.9L12 3Z"/><path d="m19 18 .6 1.4L21 20l-1.4.6L19 22l-.6-1.4L17 20l1.4-.6L19 18Z"/></>,
  arrowup: <><path d="m7 17 10-10M7 7h10v10"/></>,
  down: <><path d="m7 10 5 5 5-5"/></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
  check: <><path d="m5 12 4 4L19 6"/></>,
  close: <><path d="M18 6 6 18M6 6l12 12"/></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6"/></>,
  link: <><path d="M10 13a5 5 0 0 0 7.1 0l3-3A5 5 0 0 0 13 2.9l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7"/></>,
  info: <><circle cx="12" cy="12" r="10"/><path d="M12 11v5M12 8h.01"/></>,
  coffee: <><path d="M4 8h13v6a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V8ZM17 9h2a3 3 0 0 1 0 6h-2M3 22h17"/></>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
}

function Icon({ name, size = 20, className = '' }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{glyphs[name] || glyphs.spark}</svg>
}

function money(amount, compact = false) {
  const value = Number(amount || 0)
  return `${value.toLocaleString('hy-AM', { minimumFractionDigits: compact ? 0 : 2, maximumFractionDigits: 2 })} ֏`
}

function Avatar({ name = '?', index = 0, size = '' }) {
  return <span className={`avatar avatar-${index % 6} ${size}`}>{name.trim().charAt(0).toUpperCase() || '?'}</span>
}

function Notice({ message, danger, onClose }) {
  if (!message) return null
  return <div className={`notice ${danger ? 'notice-error' : 'notice-success'}`} role={danger ? 'alert' : 'status'}>
    <Icon name={danger ? 'info' : 'check'} size={17}/><span>{message}</span>
    <button className="icon-button" type="button" onClick={onClose} aria-label="Փակել"><Icon name="close" size={16}/></button>
  </div>
}

function Landing({ create, join, busy }) {
  const [mode, setMode] = useState('create')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const creating = mode === 'create'

  return <div className="landing">
    <div className="landing-orb orb-one"/><div className="landing-orb orb-two"/>
    <header className="landing-header wrap">
      <div className="brand-mark"><span className="brand-symbol"><Icon name="logo" size={23}/></span><span>split<span className="brand-accent">expenses.</span><small>EXPENSES MADE SIMPLE</small></span></div>
      <div className="landing-header-right"><Icon name="shield" size={17}/> Փակ խմբեր · Անվտանգ մուտք</div>
    </header>
    <main className="landing-main wrap">
      <section className="landing-copy">
        <div className="hero-tag"><Icon name="spark" size={15}/> Ավելի քիչ հաշվարկներ, ավելի շատ հիշողություններ</div>
        <h1>Կիսեք պահերը։<br/><span>Ոչ թե գլխացավերը։</span></h1>
        <p>Ճանապարհորդություն, ընկերական հավաքույթ, ընդհանուր գնումներ... Գրանցեք ծախսերը, իսկ հաշվարկները վստահեք մեզ։</p>
        <div className="features">
          <span><Icon name="check" size={15}/> Պարզ բաժանում</span>
          <span><Icon name="check" size={15}/> Հաշվեկշիռ մեկ վայրկյանում</span>
          <span><Icon name="check" size={15}/> Անձնական խմբեր</span>
        </div>
        <div className="sample-card">
          <div className="sample-top"><div><span className="sample-label">ՕՐԻՆԱԿ · ՃԱՆԱՊԱՐՀՈՐԴՈՒԹՅՈՒՆ</span><strong>Ո՞վ ում է պարտք</strong></div><span className="mini-badge"><Icon name="spark" size={12}/> Հաշվարկված</span></div>
          <div className="sample-transfer"><Avatar name="Անի" index={2}/><span>Անի <small>պետք է փոխանցի</small></span><div className="sample-line"><Icon name="arrow" size={15}/></div><Avatar name="Արամ" index={0}/><span>Արամին</span><strong>4,000 ֏</strong></div>
          <div className="sample-bottom"><div className="avatar-stack"><Avatar name="Արամ"/><Avatar name="Մարիամ" index={1}/><Avatar name="Անի" index={2}/></div><span>Ձեր խմբի բոլոր ծախսերը՝ մեկ տեղում</span></div>
        </div>
      </section>
      <section className="auth-card" aria-label="Մուտք և խմբի ստեղծում">
        <div className="auth-top"><div className="auth-icon"><Icon name={creating ? 'users' : 'key'} size={25}/></div><div className="auth-top-badge">ՍԿՍԵՆՔ <span>✦</span></div></div>
        <h2>{creating ? 'Ստեղծիր քո խումբը' : 'Բարի վերադարձ'}</h2>
        <p className="auth-subtitle">{creating ? 'Ստեղծիր փակ խումբ և սկսիր ընկերներիդ հետ հետևել ծախսերին։' : 'Մուտքագրիր խմբի գաղտնի կոդը և շարունակիր այնտեղ, որտեղ կանգ էիք առել։'}</p>
        <div className="auth-tabs" role="tablist" aria-label="Մուտքի տարբերակ">
          <button role="tab" aria-selected={creating} className={creating ? 'tab-active' : ''} onClick={() => setMode('create')} type="button">Ստեղծել խումբ</button>
          <button role="tab" aria-selected={!creating} className={!creating ? 'tab-active' : ''} onClick={() => setMode('join')} type="button">Միանալ կոդով</button>
        </div>
        {creating ? <form className="auth-form" onSubmit={e => {e.preventDefault(); create(name)}}>
          <label htmlFor="group-name">Խմբի անվանում</label>
          <div className="input-icon"><Icon name="users" size={18}/><input id="group-name" value={name} onChange={e => setName(e.target.value)} placeholder="Օր․՝ Մեր ուղևորությունը" maxLength={60} autoComplete="off" required/></div>
          <button className="btn btn-primary wide" type="submit" disabled={busy || !name.trim()}>{busy ? 'Ստեղծվում է…' : 'Ստեղծել փակ խումբ'}<Icon name="arrow" size={18}/></button>
          <p className="form-footnote"><Icon name="lock" size={15}/> Ստեղծելուց հետո կստանաս գաղտնի կոդ՝ ընկերներիդ ուղարկելու համար։</p>
        </form> : <form className="auth-form" onSubmit={e => {e.preventDefault(); join(code)}}>
          <label htmlFor="access-code">Խմբի գաղտնի կոդ</label>
          <div className="input-icon"><Icon name="key" size={18}/><input id="access-code" className="code-input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="XXXX-XXXX-XXXX-XXXX" maxLength={22} autoCapitalize="characters" autoComplete="off" required/></div>
          <button className="btn btn-primary wide" type="submit" disabled={busy || !code.trim()}>{busy ? 'Ստուգվում է…' : 'Բացել խումբը'}<Icon name="arrow" size={18}/></button>
          <p className="form-footnote"><Icon name="lock" size={15}/> Միայն գաղտնի կոդն ունեցող մարդիկ կարող են բացել խումբը։</p>
        </form>}
        <div className="auth-bottom"><Icon name="shield" size={16}/><span>Անձնական հաշիվ հարկավոր չէ։ Բոլոր անդամներն ունեն հավասար իրավունքներ։</span></div>
      </section>
    </main>
    <footer className="landing-footer wrap">© Split Expenses <span>Ստեղծված ընկերների համար <span className="heart">♥</span></span></footer>
  </div>
}

function CodeDialog({ name, code, close }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true) }
    catch { setCopied(false) }
  }
  return <div className="modal-shade" role="presentation">
    <section className="code-dialog" role="dialog" aria-modal="true" aria-labelledby="code-dialog-title">
      <div className="dialog-illustration"><Icon name="key" size={33}/><span><Icon name="spark" size={19}/></span></div>
      <div className="dialog-tag">ԽՈՒՄԲԸ ՊԱՏՐԱՍՏ Է</div>
      <h2 id="code-dialog-title">Բարի գալուստ, {name}!</h2>
      <p>Քո խումբը ստեղծված է։ Այս գաղտնի կոդը փոխանցիր ընկերներիդ, որպեսզի նրանք նույնպես կարողանան միանալ։</p>
      <div className="secret-box"><span>ՔՈ ԳԱՂՏՆԻ ԿՈԴԸ</span><strong>{code}</strong></div>
      <button type="button" className="btn btn-primary wide" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={18}/>{copied ? 'Կոդը պատճենված է' : 'Պատճենել կոդը'}</button>
      <div className="dialog-warning"><Icon name="info" size={17}/><span><strong>Պահպանիր այս կոդը։</strong> Այն ցուցադրվում է միայն հիմա։ Առանց դրա կամ գործող մուտքի՝ խումբը կրկին բացել չես կարող։</span></div>
      <button type="button" className="btn btn-text wide" onClick={close}>Պահեցի կոդը, շարունակել <Icon name="arrow" size={17}/></button>
    </section>
  </div>
}

function Dashboard({ group, busy, addMember, addExpense, leave }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [paidBy, setPaidBy] = useState('')
  const [activeView, setActiveView] = useState('overview')
  const members = group.members || []
  const expenses = group.expenses || []
  const balances = group.balances || []
  const transfers = group.transfers || []
  const highlighted = expenses.slice(0, 4)

  async function onMember(e) {
    e.preventDefault()
    if (await addMember(name)) setName('')
  }
  async function onExpense(e) {
    e.preventDefault()
    if (await addExpense({ description, amount: Number(amount), paidByMemberId: Number(paidBy) })) {
      setDescription(''); setAmount(''); setPaidBy('')
    }
  }
  return <div className="app-layout">
    <aside className="side">
      <div className="side-brand brand-mark"><span className="brand-symbol"><Icon name="logo" size={23}/></span><span>split<span className="brand-accent">expenses.</span><small>SHARED, SIMPLIFIED</small></span></div>
      <div className="side-label">ԱՇԽԱՏԱՆՔԱՅԻՆ ՏԱՐԱԾՔ</div>
      <nav className="side-menu" aria-label="Բաժիններ">
        <button type="button" className={activeView === 'overview' ? 'active' : ''} onClick={() => setActiveView('overview')}><Icon name="wallet" size={19}/> Ընդհանուր պատկեր <Icon name="arrow" size={15} className="side-link-arrow"/></button>
        <button type="button" className={activeView === 'expenses' ? 'active' : ''} onClick={() => setActiveView('expenses')}><Icon name="receipt" size={19}/> Ծախսերի պատմություն</button>
        <button type="button" className={activeView === 'balances' ? 'active' : ''} onClick={() => setActiveView('balances')}><Icon name="users" size={19}/> Հաշվեկշիռ</button>
      </nav>
      <div className="side-label groups-label">ԻՄ ԱԿՏԻՎ ԽՈՒՄԲԸ</div>
      <div className="active-group"><span className="active-group-icon"><Icon name="users" size={20}/></span><span><strong>{group.name}</strong><small>{members.length} մասնակից</small></span><span className="green-dot"/></div>
      <div className="side-grow"/>
      <div className="side-tip"><span><Icon name="spark" size={20}/></span><strong>Միասին՝ ավելի հեշտ</strong><p>Բոլոր ծախսերն արդար բաժանվում են խմբի մասնակիցների միջև։</p></div>
      <button type="button" className="leave-btn" onClick={leave}><Icon name="logout" size={18}/> Դուրս գալ խմբից <Icon name="arrow" size={15}/></button>
      <div className="side-copyright">© 2026 Split Expenses</div>
    </aside>

    <div className="content">
      <header className="dashboard-header"><div className="dash-crumb">Աշխատանքային տարածք <span>/</span> <strong>{group.name}</strong></div><div className="header-right"><span className="privacy-chip"><Icon name="lock" size={15}/> Փակ խումբ</span><div className="header-avatar"><Icon name="users" size={19}/></div></div></header>
      <main className="dashboard-main">
        <div className="dashboard-title"><div><div className="page-kicker"><span className="kicker-line"/> ԲԱՐԻ ԳԱԼՈՒՍՏ ՔՈ ԽՈՒՄԲ</div><h1>{activeView === 'expenses' ? 'Ծախսերի պատմություն' : activeView === 'balances' ? 'Հաշվեկշիռ' : 'Բոլոր ծախսերը՝ մեկ տեղում'}<span className="title-spark"> ✳</span></h1><p>{activeView === 'overview' ? 'Հետևիր ընդհանուր ծախսերին և իմացիր՝ ով ում որքան է պարտք։' : activeView === 'expenses' ? 'Բոլոր գրանցված ծախսերը՝ ըստ ժամանակի։' : 'Թվերը կհաշվարկենք մենք, ընկերությունը թող քեզ մնա։'}</p></div><span className="today-tag"><Icon name="calendar" size={17}/>{new Date().toLocaleDateString('hy-AM', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>

        <section className="summary-grid" aria-label="Հիմնական տվյալներ">
          <div className="summary-card main-stat"><div className="stat-overline">ԸՆԴՀԱՆՈՒՐ ԾԱԽՍԵՐ <span className="stat-hero-icon"><Icon name="wallet" size={22}/></span></div><strong>{money(group.totalExpenses, true)}</strong><div className="stat-bottom"><span className="stat-pill"><Icon name="arrowup" size={14}/> Բոլոր գնումները</span><span>Այս խմբում</span></div><div className="stat-art art-one"/><div className="stat-art art-two"/></div>
          <div className="summary-card"><div className="stat-overline">ՄԱՍՆԱԿԻՑՆԵՐ <span className="stat-icon stat-icon-purple"><Icon name="users" size={21}/></span></div><strong>{members.length.toLocaleString('hy-AM')}</strong><div className="stat-caption">Միասին բաժանում եք ծախսերը</div><div className="avatar-stack stat-avatars">{members.slice(0, 5).map((m, i) => <Avatar key={m.id} name={m.name} index={i}/>)}</div></div>
          <div className="summary-card"><div className="stat-overline">ԳՐԱՆՑՎԱԾ ԾԱԽՍԵՐ <span className="stat-icon stat-icon-orange"><Icon name="receipt" size={21}/></span></div><strong>{expenses.length.toLocaleString('hy-AM')}</strong><div className="stat-caption">Պահպանված SQL Server-ում</div><div className="stat-small-line"><span/><span/><span/><span/><span/><span/><span/></div></div>
        </section>

        {activeView !== 'expenses' && <div className="work-grid">
          <section className="panel members-panel"><div className="panel-head"><div><div className="panel-eyebrow">ՄԵՐ ԹԻՄԸ</div><h2>Մասնակիցներ</h2><p>Ավելացրու այն մարդկանց, ում հետ բաժանում եք ծախսերը։</p></div><span className="counter">{members.length}</span></div>
            <div className="members-list">{members.length ? members.map((m, i) => <div className="member-item" key={m.id}><Avatar name={m.name} index={i}/><span>{m.name}</span><span className="member-label">Մասնակից</span></div>) : <div className="blank-mini"><Icon name="users" size={25}/><span>Դեռ մասնակիցներ չկան։ Ավելացրու առաջինին։</span></div>}</div>
            <form className="member-form" onSubmit={onMember}><label htmlFor="member-name">Նոր մասնակից</label><div className="inline-input"><input id="member-name" value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder="Օր․՝ Արամ" required/><button className="btn btn-secondary" type="submit" disabled={busy || !name.trim()}><Icon name="plus" size={17}/> Ավելացնել</button></div></form>
          </section>
          <section className="panel add-panel"><div className="panel-head"><div><div className="panel-eyebrow">ԱՐԱԳ ԳՈՐԾՈՂՈՒԹՅՈՒՆ</div><h2>Գրանցել նոր ծախս</h2><p>Մնացած հաշվարկները մենք կանենք։</p></div><div className="panel-icon"><Icon name="plus" size={21}/></div></div>
            <form className="expense-form" onSubmit={onExpense}><label htmlFor="expense-description">Ինչի՞ համար եք վճարել</label><input id="expense-description" value={description} onChange={e => setDescription(e.target.value)} maxLength={100} placeholder="Օր․՝ ընթրիք, տաքսի, հյուրանոց" required/>
              <div className="form-split"><div><label htmlFor="expense-amount">Գումար (֏)</label><input id="expense-amount" type="number" step="0.01" min="0.01" max="1000000000" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="15000" required/></div><div><label htmlFor="expense-payer">Ո՞վ է վճարել</label><select id="expense-payer" value={paidBy} onChange={e => setPaidBy(e.target.value)} required><option value="">Ընտրիր մասնակցին</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div></div>
              <button className="btn btn-primary wide" type="submit" disabled={busy || members.length < 2}>{busy ? 'Պահպանվում է…' : 'Գրանցել ծախսը'}<Icon name="arrow" size={18}/></button>{members.length < 2 && <p className="form-hint">Ծախս գրանցելու համար պետք է առնվազն 2 մասնակից։</p>}</form>
          </section>
        </div>}

        {activeView !== 'expenses' && <div className="work-grid bottom-work">
          <section className="panel"><div className="panel-head"><div><div className="panel-eyebrow">ՀԱՇՎԱՐԿՆԵՐ</div><h2>Մասնակիցների հաշվեկշիռ</h2><p>Դրականը՝ պետք է ստանա, բացասականը՝ պետք է վճարի։</p></div><span className="panel-icon pale"><Icon name="wallet" size={20}/></span></div>
            {balances.length ? <div className="balance-table"><div className="balance-head"><span>ՄԱՍՆԱԿԻՑ</span><span>ՎՃԱՐԵԼ Է</span><span>ՄՆԱՑՈՐԴ</span></div>{balances.map((b, i) => <div className="balance-row" key={b.memberId}><span className="balance-person"><Avatar name={b.name} index={i}/><strong>{b.name}</strong></span><span className="balance-paid">{money(b.paid, true)}</span><strong className={`balance-number ${b.balance > 0 ? 'is-positive' : b.balance < 0 ? 'is-negative' : ''}`}>{b.balance > 0 ? '+' : ''}{money(b.balance, true)}</strong></div>)}</div> : <EmptyState icon="wallet" title="Հաշվեկշիռը դեռ դատարկ է" text="Ավելացրու մասնակիցներ և ծախսեր։"/>}
          </section>
          <section className="panel"><div className="panel-head"><div><div className="panel-eyebrow">ՊԱՐՏՔԵՐԻ ՓԱԿՈՒՄ</div><h2>Առաջարկվող փոխանցումներ</h2><p>Ով ում որքան փոխանցի, որպեսզի հաշիվները հավասարվեն։</p></div><span className="panel-icon mint"><Icon name="arrow" size={19}/></span></div>
            {transfers.length ? <div className="transfers">{transfers.map((t, i) => <div className="transfer-card" key={`${t.from}-${t.to}-${i}`}><div className="transfer-people"><Avatar name={t.from} index={i + 2}/><strong>{t.from}</strong><div className="transfer-arrow"><Icon name="arrow" size={16}/></div><Avatar name={t.to} index={i}/><strong>{t.to}</strong></div><strong className="transfer-money">{money(t.amount, true)}</strong></div>)}<div className="transfer-note"><Icon name="info" size={15}/> Սրանք առաջարկներ են, ոչ իրական դրամական փոխանցումներ։</div></div> : <div className="all-good"><div className="all-good-icon"><Icon name="check" size={29}/></div><strong>Ամեն ինչ հավասարակշռված է</strong><p>Այս պահին բաց պարտքեր չկան։ Երբ ծախսեր ավելացնես, այստեղ կհայտնվեն փոխանցումները։</p></div>}
          </section>
        </div>}

        {activeView !== 'balances' && <section className="panel history-panel"><div className="panel-head"><div><div className="panel-eyebrow">ԳՈՐԾԱՐՔՆԵՐԻ ՄԱՏՅԱՆ</div><h2>{activeView === 'expenses' ? 'Բոլոր ծախսերը' : 'Վերջին ծախսերը'}</h2><p>Բացիր ծախսը՝ տեսնելու, թե ինչպես է բաժանվել գումարը։</p></div>{activeView === 'overview' ? <button type="button" className="text-link" onClick={() => setActiveView('expenses')}>Դիտել բոլորը <Icon name="arrow" size={16}/></button> : <span className="counter">{expenses.length}</span>}</div>
          {expenses.length ? <div className="expense-history">{(activeView === 'expenses' ? expenses : highlighted).map((e, i) => <details className="history-row" key={e.id}><summary><div className={`expense-avatar expense-tone-${i % 4}`}><Icon name={i % 3 === 0 ? 'coffee' : i % 3 === 1 ? 'receipt' : 'wallet'} size={19}/></div><div className="history-title"><strong>{e.description}</strong><span>{e.paidByName} · {new Date(e.createdAt).toLocaleDateString('hy-AM')}</span></div><div className="history-amount">{money(e.amount, true)}</div><Icon name="down" size={18} className="history-chevron"/></summary><div className="history-shares"><div>Ծախսի բաժանումը</div>{e.shares.map(s => <p key={s.memberId}><span>{s.memberName}</span><strong>{money(s.amount)}</strong></p>)}</div></details>)}</div> : <EmptyState icon="receipt" title="Ծախսեր դեռ չկան" text="Գրանցիր առաջին ծախսը, և այն կհայտնվի այստեղ։"/>}
        </section>}
        <footer className="dashboard-footer"><span>Split Expenses · React + C# + SQL Server</span><span><Icon name="shield" size={15}/> Տվյալները տեսանելի են միայն քո խմբում</span></footer>
      </main>
    </div>
  </div>
}

function EmptyState({ icon, title, text }) {
  return <div className="empty-state"><span><Icon name={icon} size={25}/></span><strong>{title}</strong><p>{text}</p></div>
}

export default function App() {
  const [group, setGroup] = useState(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [createdCode, setCreatedCode] = useState('')

  useEffect(() => {
    let active = true
    api('/access/session')
      .then(() => api('/groups/current'))
      .then(data => { if (active) setGroup(data) })
      .catch(err => { if (active && err.status !== 401) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function act(action, message) {
    setError(''); setNotice(''); setBusy(true)
    try {
      const result = await action()
      if (message) setNotice(message)
      return result
    } catch (err) {
      setError(err.message)
      if (err.status === 401) setGroup(null)
      return null
    } finally { setBusy(false) }
  }

  async function create(name) {
    await act(async () => {
      const data = await api('/groups', { method: 'POST', body: JSON.stringify({ name }) })
      const details = await api('/groups/current')
      setGroup(details)
      setCreatedCode(data.accessCode)
    })
  }
  async function join(code) {
    await act(async () => {
      await api('/access/join', { method: 'POST', body: JSON.stringify({ code }) })
      setGroup(await api('/groups/current'))
    })
  }
  async function leave() {
    await act(async () => {
      await api('/access/leave', { method: 'POST' })
      setGroup(null)
      setCreatedCode('')
    })
  }
  async function addMember(name) {
    const result = await act(async () => {
      await api('/groups/current/members', { method: 'POST', body: JSON.stringify({ name }) })
      setGroup(await api('/groups/current'))
      return true
    }, 'Մասնակիցը հաջողությամբ ավելացվեց։')
    return !!result
  }
  async function addExpense(body) {
    const result = await act(async () => {
      await api('/groups/current/expenses', { method: 'POST', body: JSON.stringify(body) })
      setGroup(await api('/groups/current'))
      return true
    }, 'Ծախսը պահպանվեց, հաշվեկշիռը վերահաշվարկվեց։')
    return !!result
  }

  if (loading) return <div className="loading-view"><div className="loading-mark"><Icon name="logo" size={28}/></div><strong>Split Expenses</strong><span>Բեռնվում է…</span></div>
  return <>
    {group ? <Dashboard group={group} busy={busy} addMember={addMember} addExpense={addExpense} leave={leave}/> : <Landing create={create} join={join} busy={busy}/>}
    <div className="toast-area"><Notice message={error} danger onClose={() => setError('')}/><Notice message={notice} onClose={() => setNotice('')}/></div>
    {group && createdCode && <CodeDialog name={group.name} code={createdCode} close={() => setCreatedCode('')}/>}
  </>
}
