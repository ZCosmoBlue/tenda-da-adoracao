'use client';
import {useState,useEffect} from 'react';
import {defaults,type ChurchSettings} from '@/lib/church-settings';
import Community from './community';
import ScrollReveal from './scroll-reveal';
import HomeMotion from './home-motion';
import FirstVisit from './first-visit';
import Contributions from './contributions';
export default function Home(){const [settings,setSettings]=useState<ChurchSettings>(defaults),[settingsError,setSettingsError]=useState(false),[now,setNow]=useState(Date.now());useEffect(()=>{let active=true;const load=()=>fetch('/api/settings').then(r=>{if(!r.ok)throw Error();return r.json() as Promise<ChurchSettings>}).then(data=>{if(active){setSettings(data);setSettingsError(false);}}).catch(()=>{if(active)setSettingsError(true);});void load();const timer=setInterval(()=>{setNow(Date.now());void load();},60000);return()=>{active=false;clearInterval(timer);};},[]);return <><ScrollReveal/><HomeMotion/>
  <a className="skip" href="#conteudo">Pular para o conteúdo</a>
  <header className="header">
    <a className="brand" href="#inicio" aria-label="Tenda da Adoração — início"><span className="brand-logo"><img src="logo.jpeg" alt="" width="500" height="500"/></span><span>TENDA<span className="brand-sub">DA ADORAÇÃO</span></span></a>
    <nav aria-label="Navegação principal"><a href="#galeria">Galeria</a><a href="#eventos">Eventos</a><a href="#cultos">Nossos cultos</a><a href="#contribua">Contribua</a><a className="nav-button" href="#primeira-visita">Visite a Tenda <span aria-hidden="true">↗</span></a></nav>
  </header>
  <main id="conteudo">{settingsError&&<p role="status" className="settings-unavailable">Não foi possível atualizar as informações da igreja. Tente recarregar a página.</p>}{settings.notice.enabled&&(!settings.notice.expiresAt||Date.parse(settings.notice.expiresAt)>now)&&<aside className="church-notice" aria-label="Aviso da igreja"><h2>{settings.notice.title}</h2><p>{settings.notice.message}</p></aside>}
    <section className="hero" id="inicio" aria-labelledby="hero-title">
      <div className="hero-atmosphere" aria-hidden="true"><span/><span/><span/></div><div className="hero-top"><span>FÉ QUE ACOLHE. AMOR QUE TRANSFORMA.</span><span className="hero-reference">TENDA DA ADORAÇÃO</span></div>
      <div className="hero-grid"><div className="hero-copy"><span className="hero-eyebrow"><span className="theme-dot" aria-hidden="true"/> NOSSA PALAVRA TEMA</span><h1 id="hero-title" className="theme-title">Vivendo com <em>propósito</em> para poder <em>prosperar!</em></h1><div className="theme-reference"><span aria-hidden="true"/>Jeremias 29:11</div><p>Há lugar para você aqui. Encontre acolhimento, fortaleça sua fé e caminhe com a gente na presença de Deus.</p><div className="hero-actions"><a className="button light" href="#cultos">Conheça nossos cultos</a><a className="button hero-secondary" href="#essencia">Conheça a Tenda</a></div></div>
      <div className="identity-stage"><span className="identity-orbit" aria-hidden="true"/><div className="identity"><div className="identity-label">FÉ, ACOLHIMENTO E FAMÍLIA</div><div className="identity-art"><img className="hero-logo" src="logo.jpeg" alt="Logo da Tenda da Adoração" width="500" height="500"/></div><div className="identity-caption"><span>Uma igreja<br/><strong>reestruturando famílias.</strong></span></div></div><span className="identity-footnote">PORTO VELHO · RONDÔNIA</span></div></div>
      <div className="hero-bottom"><span>De portas abertas. De coração também.</span><a href="#essencia">Descubra nossa essência <span className="scroll-arrow" aria-hidden="true">↓</span></a></div>
    </section>
    <section className="essence section" id="essencia" aria-labelledby="essence-title"><div className="section-label"><span className="line"></span> NOSSA ESSÊNCIA</div><div className="essence-grid"><h2 id="essence-title">A fé nos une.<br/>O amor nos faz<br/><em>família.</em></h2><div className="essence-copy"><p className="lead">Adoração, acolhimento e cuidado com as famílias.</p><p>Na Tenda, nos reunimos para ouvir a Palavra, orar e compartilhar a vida em comunidade.</p><p>Você pode começar participando de um dos nossos cultos. Será um prazer receber você.</p></div></div></section>
    <section className="services section" id="cultos" aria-labelledby="services-title"><div className="section-label"><span className="line"></span> NOSSOS ENCONTROS</div><div className="family-heading"><h2 id="services-title">Nossos <em>cultos.</em></h2><p>Encontros semanais.<br/>Horários de Porto Velho.</p></div><div className="service-list">{settings.services.map((service,i)=><article key={i}><div className="service-day">{service.day}</div><h3>{service.name}</h3><span className="service-time">{service.time.replace(':','h')}</span></article>)}</div></section>
    <Community/><Contributions/><FirstVisit settings={settings}/>
  </main>
  <footer><a className="footer-title" href="#inicio">TENDA DA ADORAÇÃO</a><p>Uma igreja reestruturando famílias.</p><a href="#contribua">Contribua via Pix</a><a href="/administrador">Área de publicação ↗</a></footer>
</>;}
