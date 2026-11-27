import type {ChurchSettings} from '@/lib/church-settings';

export default function FirstVisit({settings}:{settings:ChurchSettings}) {
 return <section className="section first-visit visit-destination" id="primeira-visita" aria-labelledby="visit-title">
  <span id="boas-vindas" aria-hidden="true"/>
  <div className="section-label"><span className="line"/> VISITE A TENDA</div>
  <div className="visit-grid">
   <div className="visit-intro">
    <h2 id="visit-title">Esperamos<br/><em>por você.</em></h2>
    <p>Venha participar de um culto e conhecer nossa comunidade. Você e sua família são bem-vindos.</p>
    <a className="visit-schedule" href="#cultos">Consultar dias e horários <span aria-hidden="true">↑</span></a>
   </div>
   <div className="visit-location">
    <span className="visit-location-label">NOSSO ENDEREÇO</span>
    <h3>Tenda da Adoração</h3>
    <address>{settings.address}</address>
    <a className="button light" href={settings.mapsUrl} target="_blank" rel="noopener noreferrer">Traçar rota no Google Maps <span aria-hidden="true">↗</span></a>
    {(settings.whatsapp||settings.instagram)&&<div className="visit-links">
     {settings.whatsapp&&<a href={'https://wa.me/'+settings.whatsapp} target="_blank" rel="noopener noreferrer">Fale com a igreja pelo WhatsApp ↗</a>}
     {settings.instagram&&<a href={settings.instagram} target="_blank" rel="noopener noreferrer">Acompanhe no Instagram ↗</a>}
    </div>}
   </div>
  </div>
 </section>;
}
