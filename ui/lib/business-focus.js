/**
 * business-focus.js — bis zu drei Schlagwörter „Business Focus“ aus dem Firmenprofil
 * (`company_profile.description`), regelbasiert und ohne KI. Reine Logik, ohne Netz.
 *
 * Fester Themenkatalog statt freier Wortsuche: Derselbe Schwerpunkt heisst bei jedem Titel gleich
 * („Rechenzentren“), nur so lassen sich Titel später über Sektor-Hypothesen gruppieren. `key` ist der
 * stabile Schlüssel dafür, `label` nur die Anzeige. Schlüssel nicht umbenennen.
 *
 * Punkte je Thema: jede Fundstelle zählt nach Lage im Text (1. Satz 4, 2. Satz 2,5, 3. Satz 1,5, sonst 1), Wiederholungen
 * abnehmend, mal Gewicht des Themas (spezifisch > allgemein). Sätze über Umfirmierung, Gründung, Sitz,
 * Partnerschaften, Vertriebswege und Kundenbranchen zählen nicht. Themen, die nur den Sub-Sektor wiederholen (`same`), füllen höchstens auf; ein
 * Oberthema (`over`) entfällt, sobald ein spezielleres Thema gewählt ist. Eine einzelne Nennung weiter hinten zählt nicht. Zu wenig Belege → weniger als drei Schlagwörter.
 */

// [key, label, Muster, Gewicht, Sub-Sektoren (TV industry) mit derselben Aussage, Oberthemen, die dieses Thema ersetzt]
const T = [
  /* Digital */
  ['ai', 'Künstliche Intelligenz', /\b(artificial intelligence|machine learning|generative AI|agentic|AI[- ](?:powered|agents?|driven|native|based|platform|infrastructure|models?|solutions?)|AI|Künstliche[rn]? Intelligenz|KI)\b/g, 0.85],
  ['ai-infra', 'KI-Infrastruktur', /\b(AI (?:infrastructure|cloud|factory|factories|data cent(?:er|re)s?|compute|accelerat\w+|servers?|workloads?|networking)|GPUs?|graphics processing units?|high[- ]performance computing|HPC)\b/g, 1.4, [], ['ai']],
  ['datacenter', 'Rechenzentren', /\b(data ?cent(?:er|re)s?|hyperscale\w*|colocation|Rechenzentr\w+)\b/gi, 1.2],
  ['cybersecurity', 'Cybersecurity', /\b(cyber ?security|cyber[- ]?(?:threats?|attacks?|resilience)|threat (?:protection|intelligence|detection)|data loss prevention|zero trust|endpoint (?:security|protection)|(?:endpoint|cloud)(?: and cloud)? workload (?:protection|security)|network security|cloud security|firewalls?|vulnerability management|extended detection|security operations|IT-Sicherheit)\b/gi, 1.3],
  ['saas', 'Cloud-Software (SaaS)', /\b(software[- ]as[- ]a[- ]service|SaaS|cloud[- ]based (?:software|platform|solutions?|\w+ (?:platform|software|solutions?))|subscription[- ]based (?:software|platform)|software (?:platform|company|subscriptions?|solutions?|products)|cloud subscriptions?)\b/gi, 0.6],
  ['identity', 'Identitätsmanagement', /\b((?:secure )?identity (?:platform|security|management|governance|verification|and access)|access management|authentication|privileged access)\b/gi, 1.1],
  ['cloud', 'Cloud-Infrastruktur', /\b(cloud (?:infrastructure|computing|services?|hosting|storage|platform)|cloud[- ]native|infrastructure[- ]as[- ]a[- ]service|multi-?cloud|hybrid cloud|web hosting)\b/gi, 0.9],
  ['observability', 'IT-Monitoring', /\b(observability|application performance|infrastructure monitoring|log management|IT operations management|incident (?:management|response))\b/gi, 1.2],
  ['data-analytics', 'Datenanalyse', /\b(data analytics|advanced analytics|business intelligence|data (?:warehouse|lake|management|integration|platform|intelligence)|analytics (?:platform|solutions?|software)|predictive analytics|databases?)\b/gi, 0.8],
  ['devtools', 'Entwicklerwerkzeuge', /\b(software development|developers? (?:tools|platform)|DevOps|DevSecOps|low[- ]code|application (?:development|programming interfaces?)|source code|code repositor\w+)\b/g, 0.8],
  ['crm', 'Kundenmanagement (CRM)', /\b(customer (?:relationship|engagement|experience|data platform)|CRM|contact cent(?:er|re)s?|customer (?:service|support) (?:software|platform|solutions?))\b/g, 1],
  ['erp', 'Unternehmenssoftware', /\b(enterprise resource planning|ERP|enterprise (?:software|applications?|planning)|business process(?:es)? (?:management|automation)|workflow (?:automation|management)|digital workflows?|automation platform|business processes|Unternehmenssoftware)\b/g, 0.9],
  ['hr-software', 'Personal & Gehalt', /\b(human capital management|payroll|human resources?|workforce management|talent (?:management|acquisition)|HCM)\b/g, 1],
  ['staffing', 'Personaldienstleistung', /\b(staffing|recruitment|temporary (?:employment|help)|outplacement|Zeitarbeit)\b/gi, 1.2],
  ['fintech-software', 'Finanzsoftware', /\b((?:accounting|tax|financial management|banking|expense management|spend management|treasury) (?:software|platforms?|solutions?)|core banking|accounts payable|invoicing)\b/gi, 1],
  ['design-software', 'Design- & CAD-Software', /\b(computer[- ]aided (?:design|engineering|manufacturing)|CAD|product lifecycle management|simulation software|electronic design automation|EDA|building information modell?ing|creative (?:software|cloud)|digital twins?)\b/g, 1.3],
  ['collaboration', 'Kommunikation & Kollaboration', /\b(unified communications?|video (?:conferenc\w+|collaboration|communications?)|HD video|\w+ Meetings|electronic signatures?|e-signature|collaboration (?:platform|software|tools|solutions)|team messaging|business phone)\b/gi, 1.1],
  ['storage', 'Datenspeicher', /\b(data storage|flash (?:memory|storage)|solid[- ]state drives?|SSDs?|hard (?:disk )?drives?|(?<!generation and )(?<!energy )storage (?:solutions?|devices?|platform|hardware)|backup|data protection|NAND|DRAM)\b/g, 1.1],
  ['servers', 'Server & Hardware', /\b(servers?|workstations?|desktops?|notebooks?|laptops?|personal computers?|PCs)\b/g, 0.75, ['Computer Processing Hardware']],
  ['it-services', 'IT-Dienstleistung', /\b(IT (?:services|consulting|outsourcing)|information technology (?:services|consulting|solutions)|systems? integrat(?:ion|or)|managed services|digital transformation|business process (?:outsourcing|services)|technology consulting|IT-Dienst\w+)\b/gi, 0.8, ['Information Technology Services']],
  ['gov-it', 'Behörden & öffentliche Hand', /\b(government (?:agencies|customers|services|entities|clients)|public (?:sector|safety)|federal (?:agencies|government|civilian)|law enforcement|municipalities)\b/gi, 0.55],
  ['quantum', 'Quantencomputing', /\bquantum[- ](?:comput\w+|processors?|systems?|annealing|sensing|technolog\w+)\b/gi, 1.6],
  ['blockchain', 'Krypto & Blockchain', /\b(bitcoins?|crypto\w*|blockchain|digital assets?|stablecoins?|ethereum)\b/gi, 1.4],
  ['adtech', 'Online-Werbung', /\b(digital advertising|advertis(?:ing|ers?)|ad (?:tech\w*|exchange|network)|marketing technology|performance marketing|programmatic|(?:digital |performance |omnichannel )?marketing (?:platform|automation|cloud|solutions|software|services)|(?:retail|performance) media|personalized ads|search engine|publishers|Werbung)\b/gi, 0.9, ['Advertising/Marketing Services']],
  ['social', 'Soziale Netzwerke', /\b(social (?:media|network\w*)|social news|messaging app\w*|digital communit\w+|online communit\w+|online dating|dating (?:app\w*|products))\b/gi, 0.95],
  ['ecommerce', 'E-Commerce', /\b(e-?commerce|online (?:retail\w*|marketplaces?|shop\w*|stores?|sales)|digital (?:commerce|marketplaces?)|Onlinehandel|Online-?Shops?)\b/gi, 0.9, ['Internet Retail']],
  ['gaming', 'Videospiele', /\b(video ?games?|(?:mobile|online|interactive|computer) (?:games?|entertainment)|gamers?|e-?sports|immersive (?:platform|experiences?)|Computerspiele)\b/gi, 1.2],
  ['streaming', 'Streaming & Film', /\b(streaming (?:platforms?|services?|content|video)|(?:feature|licensed|independent|produces and distributes) films?|films and|motion pictures?|television (?:series|programm\w*|shows?|content)|movies|theatrical)\b/gi, 1.1, ['Movies/Entertainment']],
  ['broadcast', 'TV & Radio', /\b(broadcast\w*|television (?:stations?|networks?)|radio stations?|cable networks?|Fernsehsender)\b/gi, 1, ['Broadcasting']],
  ['publishing', 'Verlag & Medien', /\b(newspapers?|magazines?|publish(?:es|ing)|journals?|books?|Verlag\w*|Zeitung\w*)\b/gi, 0.8],
  ['music-live', 'Musik & Live-Events', /\b(music|concerts?|live (?:events?|entertainment)|festivals?|Musik)\b/gi, 1.05],
  ['education', 'Bildung', /\b(education\w* (?:services|programs?|products|platform|content|institutions)|online (?:learning|courses|education)|e-?learning|universit\w+ programs?|post-?secondary education|degree programs|schools|students|learners|tutoring)\b/gi, 0.85],

  /* Halbleiter und Elektronik */
  ['chips', 'Halbleiter', /\b(semiconductors?|integrated circuits?|microcontrollers?|microprocessors?|system[- ]on[- ]chips?|SoCs?|chipsets?|Halbleiter)\b/gi, 0.95, ['Semiconductors']],
  ['chip-equipment', 'Halbleiter-Ausrüstung', /\b(semiconductor (?:capital |manufacturing |production |processing |process |test )?equipment|wafer (?:fabrication|processing|inspection|packaging|handling)|lithograph\w+|deposition|epitax\w+|metrology|etch\w*|(?:wafer|die) bond\w+|automat\w+ test equipment)\b/gi, 1.4, ['Electronic Production Equipment'], ['chips']],
  ['memory', 'Speicherchips', /\b(DRAM|NAND|NOR flash|memory (?:chips?|products?|solutions|interface)|high[- ]bandwidth memory|HBM)\b/g, 1.5, [], ['chips', 'storage']],
  ['power-semi', 'Leistungselektronik', /\b(power (?:semiconductors?|management (?:ICs?|integrated|solutions|products)|conversion|electronics|modules?|discretes?)|silicon carbide|gallium nitride|SiC|GaN|inverters?|MOSFETs?|IGBTs?|Leistungselektronik)\b/g, 1.2],
  ['analog-rf', 'Analog- & HF-Chips', /\b(analog(?:ue)?(?: and| semiconductors?| integrated|,)|mixed[- ]signal|radio frequency (?:integrated|identification|power|products|semiconductors?|components?|solutions)|RF (?:solutions|products|semiconductors?|components|front)|amplifiers?)\b/gi, 1.1],
  ['photonics', 'Optik & Photonik', /\b(photonics?|optical (?:networking|components?|transceivers?|communications?|modules?|interconnects?|systems?|products|fibers?)|lasers?|transceivers?|optoelectronic\w*|lens(?:es)?|Photonik)\b/gi, 1.2],
  ['fiber', 'Glasfaser & Breitband', /\b(fib(?:er|re)[- ](?:optics?|network|broadband|to[- ]the)|broadband|high[- ]speed internet|Glasfaser\w*)\b/gi, 1.05],
  ['network-gear', 'Netzwerktechnik', /\b(network(?:ing)? (?:equipment|products|solutions|hardware|infrastructure|platforms?|connectivity)|ethernet|routers?|switches|routing|SD-WAN|wireless infrastructure|connectivity (?:solutions|products))\b/gi, 0.9, ['Computer Communications']],
  ['mobile-telecom', 'Mobilfunk', /\b(wireless (?:services?|communications?|voice|telecommunications?)|mobile (?:voice|communications?|telephony|telecommunications?|network|phone services)|5G|Mobilfunk\w*)\b/gi, 1, ['Wireless Telecommunications']],
  ['towers', 'Funkmasten', /\b((?:cell|wireless|communications?|telecom\w*|broadcast) (?:towers?|sites)|small cells?|Funkm\w+)\b/gi, 1.6],
  ['satellite', 'Satelliten & Raumfahrt', /\b(satellites?|space(?:craft)?(?: systems?| launch\w*| exploration| solutions| infrastructure)|spacecraft|launch (?:services|vehicles?)|rockets?|lunar|orbit\w*|Raumfahrt)\b/gi, 1.4],
  ['pcb', 'Leiterplatten & Bauteile', /\b(printed circuit\w*|circuit boards?|connectors?|capacitors?|passive components?|cable assemblies|interconnect (?:products|solutions|systems)|Leiterplatten)\b/gi, 1.1, ['Electronic Components']],
  ['ems', 'Elektronik-Auftragsfertigung', /\b(electronics? manufacturing services|EMS|contract manufactur\w+|original design manufactur\w+)\b/g, 1.2],
  ['display', 'Displays & Beleuchtung', /\b(OLEDs?|(?:flat[- ]panel |digital |electronic )?displays?(?= (?:and|technolog|products|panels|solutions|materials|applications))|LEDs?|light[- ]emitting|lighting(?: products| solutions| controls)?|luminaires?|Beleuchtung)\b/g, 1],
  ['sensors', 'Sensorik & Messtechnik', /\b(sensors?|sensing|lidar|test(?:ing)? and measurement|measur(?:ement|ing) (?:instruments?|technolog\w+|solutions|systems|products)|inspection (?:systems?|solutions)|machine vision|(?:radiation|leak|gas) detection|Messtechnik)\b/gi, 0.9],
  ['consumer-elec', 'Unterhaltungselektronik', /\b(consumer electronics|smartphones?|headphones?|speakers|wearables?|tablets(?=, | and )(?!.{0,20}capsul)|smart home|televisions|OLEDs?|soundbars|home entertainment|Unterhaltungselektronik)\b/gi, 0.8, ['Electronics/Appliances']],
  ['iot', 'Vernetzte Geräte (IoT)', /\b(internet of things|IoT|RFID|connected (?:devices|vehicles?|operations|items)|telematics|fleet (?:management|safety))\b/gi, 1.05],
  ['robotics', 'Robotik & Automatisierung', /\b(robot\w*|industrial automation|factory automation|automation (?:solutions|systems|technolog\w+|products|equipment)|process automation|motion control|warehouse automation|cobots?|Automatisierung\w*)\b/gi, 1.15],
  ['3d-print', '3D-Druck', /\b(3D print\w*|additive manufacturing|3D-Druck)\b/gi, 1.4],
  ['drones', 'Drohnen', /\b(drones?|unmanned (?:aer\w+|aircraft|systems?|vehicles?|surface|ground)|counter-(?:UAS|drone)|UAVs?|Drohnen)\b/gi, 1.5],

  /* Industrie, Verteidigung, Bau */
  ['defense', 'Verteidigung', /\b((?<!cyber )(?<!threat )defen[cs]e|military(?! install)|missiles?|munitions?|ammunition|weapons?|warfare|armou?red|naval|combat (?:systems|vehicles|aircraft)|radars?|Rüstung\w*|Verteidigung\w*)\b/gi, 1.1],
  ['aerospace', 'Luftfahrttechnik', /\b(aerospace|aircraft (?:engines?|components?|parts|systems|structures)|jet engines?|commercial (?:aircraft|aviation|airplanes?)|avionics|aero ?engines?|airframes?|aviation|helicopters?|Luftfahrt\w*)\b/gi, 1],
  ['airline', 'Fluggesellschaft', /\b(airlines?|passenger (?:air|flights?)|air transportation|scheduled (?:air|flights)|passenger and cargo transportation|passenger transportation services on|Fluggesellschaft\w*)\b/gi, 0.9, ['Airlines']],
  ['aircraft-leasing', 'Flugzeugleasing', /\b(aircraft leas\w+|leas\w+ (?:of )?(?:commercial )?(?:aircraft|jet|engines))\b/gi, 1.6, [], ['airline']],
  ['construction', 'Bau & Infrastruktur', /\b(construction (?:services|projects?|company|and engineering|management)|civil (?:engineering|construction|infrastructure)|infrastructure (?:construction|projects?)|general contract\w+|engineering,? (?:procurement|and construction)|highways?|bridges|tunnels|Bauunternehmen|Tiefbau|Hochbau)\b/gi, 0.95],
  ['building-mat', 'Baustoffe', /\b(cement|concrete|aggregates|asphalt|building (?:materials|products)|roofing|insulation|gypsum|drywall|bricks?(?![- ,]{1,2}(?:and[- ])?mortar)|(?<!brick[- ]and[- ])(?<!bricks[- ]and[- ])(?<!brick, )mortar(?!s? stores)|Baustoffe|Zement|Beton)\b/gi, 1.15],
  ['hvac', 'Klima- & Heiztechnik', /\b(HVAC|heating,? (?:ventilation|and cooling|and air)|air conditioning|heat pumps?|refrigeration|thermal management|climate (?:solutions|control)|boilers?|cooling (?:systems?|solutions|equipment)|ventilation|Wärmepumpen|Klimatechnik|Heiztechnik)\b/gi, 1.15],
  ['machinery', 'Maschinenbau', /\b(machine tools?|machinery|industrial (?:machines|equipment)|presses|compressors?|contract compression|gearboxes|bearings|(?:roller|ball) bearing|Maschinenbau\w*|Werkzeugmaschinen)\b/gi, 0.75, ['Industrial Machinery', 'Trucks/Construction/Farm Machinery']],
  ['pumps', 'Pumpen & Fluidtechnik', /\b(pumps?(?! and dump)|valves?|fluid (?:handling|management|power|control)|flow control|filtration|hydraulics?|pneumatic\w*|Pumpen|Ventile)\b/gi, 0.8],
  ['heavy-equip', 'Bau- & Landmaschinen', /\b(construction (?:equipment|machinery|machines)|excavators?|tractors?|(?:farm|agricultural) (?:equipment|machinery)|combine harvesters?|cranes?|forklifts?|(?:wheel )?loaders|mining equipment|material handling|aerial work|Baumaschinen|Landmaschinen|Gabelstapler)\b/gi, 1.15],
  ['equipment-rental', 'Gerätevermietung', /\b(equipment rentals?|rental (?:services|fleet|equipment)|rents (?:equipment|tools))\b/gi, 1.2],
  ['trucks', 'Lkw & Nutzfahrzeuge', /\b((?:heavy|medium|light)[- ]duty (?:trucks?|vehicles|commercial)|commercial vehicles?|buses|Nutzfahrzeuge|Lastkraftwagen)\b/gi, 0.9],
  ['grid', 'Stromnetz & Elektrotechnik', /\b(transformers?|switchgear|(?:electric(?:al)?|power|smart) grids?|grid (?:infrastructure|solutions|technolog\w+|modernization|connection)|power (?:distribution|transmission|quality|systems)|electrical (?:equipment|products|components|systems|infrastructure)|low[- ]voltage|high[- ]voltage|medium[- ]voltage|transmission (?:lines|and distribution)|substations?|Stromnetz\w*|Energietechnik)\b/gi, 1],
  ['packaging', 'Verpackung', /\b(packaging (?:solutions|products|materials)|corrugated|containerboard|cartons?|beverage cans|glass containers?|Verpackung\w*)\b/gi, 1, ['Containers/Packaging']],
  ['waste', 'Entsorgung & Recycling', /\b(waste (?:management|collection|disposal|services|treatment)|landfills?|recycl\w+|hazardous waste|scrap|environmental services|Entsorgung|Recycling)\b/gi, 0.95],
  ['security-services', 'Sicherheitstechnik', /\b(security (?:guard\w*|services|alarm\w*|and safety)|alarm systems?|video (?:surveillance|security)|access control|fire (?:and life safety|safety|protection|detection)|electronic security|body (?:cameras|worn)|smart (?:locks|security)|Brandschutz)\b/gi, 0.9],
  ['facility', 'Gebäudedienste', /\b(facilit(?:y|ies) (?:management|services|solutions|maintenance)|janitorial|uniforms?|pest control|food service management|plumbing|landscaping|Gebäude(?:management|technik|dienste))\b/gi, 0.9],
  ['consulting', 'Beratung', /\b((?:management|engineering|strategy|economic|professional|scientific|business|operational|financial) (?:and \w+ )?consulting|consulting (?:firm|company|services)|Unternehmensberatung|Beratungs\w+)\b/gi, 0.8],
  ['plastics', 'Kunststoffe', /\b(plastics?(?: products| packaging| components)?|elastomers?|rubber products|Kunststoff\w*)\b/gi, 0.85],
  ['testing', 'Prüfung & Zertifizierung', /\b(testing,? inspection|inspection,? (?:testing|and certification)|certification (?:services)?|calibration services|TIC services)\b/gi, 1],

  /* Energie und Rohstoffe */
  ['nuclear', 'Kernenergie', /\b(nuclear (?:power|energy|reactors?|fuel|generation|industry|technolog\w+|facilit\w+|plants?|&)|small modular reactors?|uranium|reactors|Kernkraft\w*|Kernenergie|Uran)\b/gi, 1.4],
  ['solar', 'Solarenergie', /\b(solar|photovoltaic\w*|Photovoltaik)\b/gi, 1.05],
  ['wind', 'Windenergie', /\b(wind (?:turbines?|farms?|power|energy|parks?|projects?|generation)|onshore and offshore|offshore wind|Wind(?:energie|kraft\w*|parks?))\b/gi, 1.15],
  ['renewables', 'Erneuerbare Energien', /\b(renewable (?:energy|power|natural gas|generation|fuels)|clean energy|green (?:energy|power)|hydroelectric|geothermal|Erneuerbare\w*)\b/gi, 0.9],
  ['battery', 'Batterien & Speicher', /\b(batter(?:y|ies)|energy storage|lithium[- ]ion|Batterie\w*|Energiespeicher)\b/gi, 1.05],
  ['hydrogen', 'Wasserstoff', /\b(hydrogen|fuel cells?|electroly[sz]ers?|Wasserstoff|Brennstoffzelle\w*)\b/gi, 1.25],
  ['ev-charging', 'Ladeinfrastruktur', /\b((?:EV|electric vehicle|e-mobility|vehicle) charg\w+|charging (?:stations?|infrastructure|solutions|networks?)|superchargers?|Ladeinfrastruktur|Ladesäulen)\b/gi, 1.2],
  ['gas-power', 'Gasturbinen & Kraftwerke', /\b(gas turbines?|steam turbines?|power (?:plants?|generation|generating)|generators?|gensets?|Kraftwerke?)\b/gi, 0.95],
  ['utility-power', 'Stromversorgung', /\b((?:generates?|generation|transmits|distribut\w+|sale|sells|supply|supplies|retail)[^.;]{0,60}\belectric(?:ity)?|electric (?:utility|utilities|service)|regulated electric|Stromversorg\w+)\b/gi, 0.9, ['Electric Utilities']],
  ['utility-gas', 'Gasversorgung', /\b((?:distribut\w+|transports?|stor\w+|retail|deliver\w+)[^.;]{0,40}natural gas|natural gas (?:distribution|utility|utilities|customers|services?)|Gasversorg\w+)\b/gi, 0.95, ['Gas Distributors']],
  ['water', 'Wasser & Abwasser', /\b((?:drinking |potable |waste)?water (?:and wastewater|utilit\w+|treatment|services?|supply|technolog\w+|infrastructure|solutions|distribution)|wastewater|desalination|Abwasser|Wasserversorgung)\b/gi, 1, ['Water Utilities']],
  ['oil-gas', 'Öl- & Gasförderung', /\b(crude oil|oil and (?:natural )?gas (?:exploration|properties|production|reserves)|(?:exploration|development),? (?:development,? )?and production|exploration (?:for|of)[^.;]{0,30}oil|(?:natural gas and oil|oil and gas) properties|proved reserves|shale|Permian|Erdöl\w*)\b/gi, 0.95, ['Oil & Gas Production', 'Integrated Oil']],
  ['refining', 'Raffinerie & Kraftstoffe', /\b(refin(?:es|ing|er(?:y|ies))|petroleum products?|gasoline|diesel fuels?|motor fuels?|jet fuel|biofuels?|ethanol|renewable diesel|lubricants?|Raffinerie\w*)\b/gi, 0.95, ['Oil Refining/Marketing']],
  ['pipelines', 'Pipelines & Midstream', /\b((?:natural gas|gas|oil|crude|liquids|transmission|interstate|petroleum) pipelines?|pipelines? (?:and|systems?|transport\w*|network)|midstream|gathering (?:systems?|and processing)|natural gas liquids|NGLs?)\b/gi, 1.05, ['Oil & Gas Pipelines']],
  ['natural-gas', 'Erdgas', /\b(natural gas(?! liquids| distribut| utilit| pipelin)|Erdgas)\b/gi, 0.8],
  ['lng', 'Flüssiggas (LNG)', /\b(LNG|liquefied natural gas|liquefaction|regasification|Flüssig(?:erd)?gas)\b/gi, 1.25],
  ['oil-services', 'Ölfelddienste & Bohrung', /\b(oilfield|drilling (?:services|rigs?|contract\w*|fluids|equipment)|hydraulic fracturing|well (?:completion|construction|services)|wellhead|offshore drilling)\b/gi, 1.1, ['Oilfield Services/Equipment', 'Contract Drilling']],
  ['gold-silver', 'Gold & Silber', /\b(gold|silver|platinum|palladium|precious metals?|Precious metals?|Edelmetalle?|Gold(?= (?:and|mine|project|exploration))|Silber)\b(?! (?:card|status|level))/g, 1.05],
  ['copper', 'Kupfer', /\b(copper|Kupfer)\b/gi, 1.05],
  ['steel', 'Stahl', /\b(steel(?:making)?|iron ore|hot[- ]rolled|Stahl\w*)\b/gi, 0.85, ['Steel']],
  ['aluminum', 'Aluminium', /\b(alumini?um|bauxite|alumina)\b/gi, 0.85, ['Aluminum']],
  ['lithium', 'Lithium', /\b(lithium(?![- ]ion)|spodumene)\b/gi, 1.4],
  ['rare-earth', 'Seltene Erden & Spezialmetalle', /\b(rare earths?|tungsten|antimony|titanium|cobalt|nickel|vanadium|tantalum|specialty (?:metals|alloys)|critical minerals|Seltene Erden)\b/gi, 1],
  ['mining', 'Bergbau', /\b(min(?:es|ing) (?:operations|projects?|properties|company|of)|mineral (?:exploration|properties|resources)|explores for|ore|coal|Bergbau)\b/gi, 0.7],
  ['industrial-gas', 'Industriegase', /\b((?:industrial|atmospheric|process|specialty|medical) gas(?:es)?|oxygen, nitrogen|nitrogen|argon|helium|Industriegase)\b/gi, 1.05],
  ['spec-chem', 'Spezialchemie', /\b(specialty (?:chemicals?|materials)|chemicals?|additives|catalysts?|polymers?|silicones?|surfactants?|resins?|adhesives?|Chemi(?:e|kalien)|Spezialchemie)\b/gi, 0.8, ['Chemicals: Specialty', 'Chemicals: Major Diversified']],
  ['coatings', 'Farben & Beschichtungen', /\b(coatings?|paints?|pigments?|varnishes|Lacke|Farben)\b/gi, 1],
  ['agri', 'Agrarchemie & Saatgut', /\b(fertili[sz]ers?|crop (?:protection|nutrition|science|nutrients)|(?<!and )(?<!, )seeds|herbicides?|insecticides?|fungicides?|potash|phosphate|Dünger|Düngemittel|Pflanzenschutz|Saatgut)\b/gi, 1.05, ['Chemicals: Agricultural']],

  /* Gesundheit */
  ['oncology', 'Onkologie', /\b(cancers?|oncology|tumou?rs?|carcinoma|leuk[a]?emia|lymphoma|myeloma|melanoma|glioma|Krebs\w*|Onkologie)\b/gi, 1.15],
  ['immunology', 'Immunologie & Entzündung', /\b(immunology|autoimmune|inflammat\w+|rheumatoid arthritis|psoria\w+|atopic dermatitis|ulcerative colitis|Crohn\W?s|lupus|Immunologie)\b/gi, 1.05],
  ['rare-disease', 'Seltene Krankheiten', /\b(rare (?:\w+ )?(?:diseases?|disorders?|conditions?)|orphan (?:drugs?|diseases?)|Duchenne|cystic fibrosis|h[a]?emophilia|muscular dystrophy|amyloidosis|hereditary angioedema|seltene Krankheiten)\b/gi, 1.15],
  ['neurology', 'Neurologie & Psychiatrie', /\b(neurolog\w+|neuroscience|central nervous system|CNS|Alzheimer\W?s|Parkinson\W?s|schizophrenia|depress(?:ive|ion)|epilep\w+|migraine|multiple sclerosis|narcolepsy|insomnia|neuropsychiatr\w+|neurodegenerat\w+|bipolar|Neurologie)\b/gi, 1.05],
  ['obesity-diabetes', 'Diabetes & Adipositas', /\b(diabet(?:es|ic)|obesity|GLP-1|insulin|glucose monitor\w*|weight (?:loss|management)|MASH|NASH|metabolic (?:diseases?|dysfunction)|Diabetes|Adipositas)\b(?! macular)/g, 1.15],
  ['cardio', 'Herz-Kreislauf', /\b(cardiovascular|cardiac|cardiolog\w+|heart (?:failure|valves?|disease|rhythm)|cardiomyopathy|hypertension|atrial fibrillation|stroke|vascular|electrophysiology|thrombo(?:sis|embol\w+)|Herz\w*)\b/gi, 1],
  ['ophthalmology', 'Augenheilkunde', /\b(ophthalm\w+|macular|retina\w*|eye (?:care|diseases?|health)|contact lenses|glaucoma|vision (?:care|correction)|dry eye|eyewear|eyeglasses|Augen\w*)\b/gi, 1.15],
  ['infectious', 'Infektionskrankheiten & Impfstoffe', /\b(vaccines?|infectious diseases?|infections?|antiviral|antibiotics?|HIV|hepatitis|influenza|COVID-19 (?:vaccines?|tests?)|Impfstoffe?)\b/gi, 0.95],
  ['gene-therapy', 'Gen- & Zelltherapie', /\b(gene (?:therap\w+|edit\w+)|cell(?:ular)? therap\w+|CRISPR|CAR[- ]?T|RNA(?:i|[- ](?:therap\w+|interference|based))|mRNA|siRNA|genetic medicines?|oligonucleotides?|Gentherapie)\b/g, 1.25],
  ['antibodies', 'Antikörper-Therapien', /\b((?:monoclonal |bispecific |drug )?antibod(?:y|ies)|antibody[- ]drug conjugates?|ADCs?|Antikörper)\b/g, 0.9],
  ['small-molecule', 'Wirkstoffentwicklung', /\b(small molecules?|inhibitors?|(?:lead )?product candidates?|clinical[- ]stage|preclinical|phase [1-3I]+|drug candidates?|biopharmaceuticals?|Wirkstoffe?)\b/gi, 0.45],
  ['generics', 'Generika & Biosimilars', /\b(generics?(?: drugs| pharmaceuticals| medicines)?|biosimilars?|over-the-counter|OTC|Generika)\b/gi, 0.95, ['Pharmaceuticals: Generic']],
  ['cdmo', 'Pharma-Auftragsforschung (CRO/CDMO)', /\b(contract (?:research|development)[^.;]{0,40}|CDMO|CRO|bioprocess\w*|biologics manufacturing|clinical (?:research|trial) (?:services|solutions)|drug (?:discovery|development) (?:services|tools|solutions|software)|fill[- ](?:and[- ])?finish)\b/g, 1.05],
  ['life-science-tools', 'Labor & Life-Science-Tools', /\b(life sciences?|laborator(?:y|ies)|mass spectrometry|chromatography|reagents?|consumables|(?:DNA|gene|genomic|next[- ]generation) sequenc\w+|genomic\w*|proteomic\w*|bioanalytical|Labor(?:technik|geräte|diagnostik))\b/gi, 0.8],
  ['diagnostics', 'Diagnostik', /\b(diagnostics?|(?:genetic|blood|laboratory|genomic|clinical|screening) test\w*|cell-free DNA|gene expression|assays?|liquid biops\w+|pathology|Diagnostik\w*)\b/gi, 0.95],
  ['imaging', 'Medizinische Bildgebung', /\b((?:medical|diagnostic|molecular) imaging|ultrasound|magnetic resonance|computed tomography|MRI|X-ray|radiolog\w+|mammography|radiopharmaceuticals?|nuclear medicine|radiation (?:oncology|therapy)|dosimetry|Bildgebung)\b/gi, 1.15],
  ['surgical', 'Chirurgie & OP-Technik', /\b(surg(?:ical|ery|eries|eons?)|minimally invasive|endoscop\w+|operating room|catheters?|Chirurgie)\b/gi, 0.85],
  ['transplant', 'Transplantation', /\b(transplant\w*|organ (?:health|preservation|care)|Transplantation\w*)\b/gi, 1.4],
  ['ortho', 'Orthopädie & Implantate', /\b(orthop[a]?edics?|spin(?:e|al)|(?:knee|hip|joint) (?:replacement|implants?|reconstruction)|implants?|sports medicine|prosthe\w+|Orthopädie|Implantate|Hörgeräte|hearing aids?)\b/gi, 1],
  ['dental', 'Dental', /\b(dental|orthodont\w*|dentists?|clear aligners?|Zahn\w*)\b/gi, 1.25],
  ['patient-monitoring', 'Patientenüberwachung', /\b((?:remote |patient )(?:patient )?monitoring|vital signs|respiratory|ventilators?|sleep apnea|infusion|dialysis|Dialyse|anesthesia|critical care)\b/gi, 0.9],
  ['hospitals', 'Kliniken & Pflege', /\b(hospitals(?= and| ,|,? [a-z]+ care)|acute care|(?:home|behavioral) health(?:care)?|hospices?|skilled nursing|senior living|assisted living|surgery centers?|outpatient|urgent care|clinics|nursing homes?|rehabilitation|physical therapy|physicians? (?:practices?|groups?)|Kliniken|Krankenhäuser|Pflege\w*)\b/gi, 0.8, ['Hospital/Nursing Management']],
  ['digital-health', 'Digitale Gesundheit', /\b(telehealth|telemedicine|digital health|virtual care|electronic (?:health|medical) records?|healthcare (?:technology|software|IT)|health information|health ?care (?:analytics|data))\b/gi, 1.1],
  ['health-insurance', 'Krankenversicherung', /\b(health (?:insurance|plans?|benefits)|medicare(?: advantage)?|medicaid|managed care|pharmacy benefits?|Krankenversicherung)\b/gi, 0.9, ['Managed Health Care']],
  ['pharma-distribution', 'Apotheken & Pharmahandel', /\b(pharmac(?:y|ies)|drug ?stores?|pharmaceutical (?:distribution|wholesal\w+|products distribution)|Apotheken?|Arzneimittelhandel|Pharmahandel)\b/gi, 0.75],
  ['aesthetics', 'Ästhetik & Dermatologie', /\b(aesthetics?|dermatolog\w+|botulinum|dermal fillers?|breast implants|acne|Ästhetik)\b/gi, 1.05],
  ['womens-health', 'Frauengesundheit & Fertilität', /\b(women\W?s health(?:care)?|fertility|contracepti\w+|menopaus\w+|endometriosis|reproductive)\b/gi, 1.15],
  ['animal-health', 'Tiergesundheit & Haustiere', /\b(animal health|dog(?:s| food| treats)|cats?(?: food)?|veterinar\w+|pets?(?= (?:food|care|suppl\w+|owners|products|insurance|parents))|companion animals?|livestock|pet|Tier(?:gesundheit|arznei\w*|bedarf|nahrung))\b/gi, 1.15],

  /* Finanzen und Immobilien */
  ['payments', 'Zahlungsverkehr', /\b(payments? (?:processing|solutions?|services?|platform|network|technolog\w+|acceptance|products)|merchant (?:acquiring|services|solutions)|point[- ]of[- ]sale|money transfers?|payments company|healthcare payments|merchant and network|digital wallets?|remittance\w*|Zahlungs\w+)\b/gi, 1.05],
  ['cards', 'Kreditkarten', /\b((?:credit|charge|debit|prepaid|gift) cards?|card (?:issuing|network|services)|Kreditkarten)\b/gi, 0.8],
  ['consumer-lending', 'Konsumentenkredite', /\b((?:consumer|personal|student|auto(?:mobile)?|unsecured|installment|vehicle) (?:loans?|lending|finance|financing)|lines? of credit|pawn\w*|buy now,? pay later|point-of-sale financing|lending (?:platform|marketplace)|Konsumentenkredite|Ratenkredite)\b/gi, 0.85],
  ['mortgage', 'Hypotheken & Baufinanzierung', /\b(mortgages?(?:[- ](?:loans?|lending|banking|backed|servicing|origination|insurance))?|home loans?|Hypotheken\w*|Baufinanzierung|Pfandbrief\w*)\b/gi, 0.85],
  ['commercial-lending', 'Firmenkredite', /\b(commercial (?:loans?|lending|banking|and industrial)|corporate (?:banking|lending|loans?)|small (?:and medium[- ]sized )?business(?:es)? (?:loans?|lending)|transaction banking|working capital|trade finance|equipment (?:financ\w+|leas\w+)|factoring|Firmenkunden\w*|Mittelstand\w*)\b/gi, 0.75],
  ['retail-banking', 'Privatkundengeschäft (Bank)', /\b((?:traditional )?retail(?:, wholesale)?[^.;]{0,30} banking|digital banking|(?:checking|savings|demand|time|money market|deposit) (?:and \w+ )?(?:accounts?|deposits?|products)|certificates of deposit|(?:retail|consumer|private and business) banking|Privatkunden\w*|Girokont\w+)\b/gi, 0.7],
  ['wealth', 'Vermögensverwaltung', /\b(wealth (?:management|advisory)|(?:investment|institutional|global) asset management|asset and wealth management|asset management (?:services|business|segment|products|company|firm)|investment (?:management|advis\w+)|private banking|mutual funds?|exchange[- ]traded funds?|ETFs|Vermögensverwaltung)\b/gi, 0.85, ['Investment Managers']],
  ['private-equity', 'Private Equity & Credit', /\b(private (?:equity|credit|markets?|debt)|buyouts?|growth capital|venture capital|alternative (?:asset|investment)s?|leveraged buy\w*|middle[- ]market (?:companies|compan\w+)|mezzanine|Beteiligung\w*)\b/gi, 1],
  ['ib-trading', 'Investmentbanking & Handel', /\b(investment banking|(?:securities|equity|institutional) (?:trading|brokerage|sales)|brokerage|underwriting (?:of )?(?:securities|equity)|market[- ]making|mergers and acquisitions|M&A|capital markets?|Wertpapierhandel)\b/gi, 0.75, ['Investment Banks/Brokers']],
  ['exchanges', 'Börsen & Finanzdaten', /\b((?:stock|securities|derivatives|futures|options) exchanges?(?! commission)|clearing(?: house| services)|market data|(?:regulated |operates )exchanges|contract markets|clearing houses|listings venues|index(?:es)? (?:provider|licens\w+|products)|credit (?:ratings?|scores?|bureau|reporting)|benchmarks?|Börsenbetreiber)\b/gi, 0.9],
  ['pc-insurance', 'Sach- & Haftpflichtversicherung', /\b(property (?:and|&) casualty|(?:car|van|auto(?:mobile)?|home(?:owners)?|commercial|general|liability|casualty|property|workers\W? compensation|marine|motor) (?:insurance|liability)|casualty|insurance underwriting|Sachversicherung\w*|Haftpflicht\w*)\b/gi, 0.8, ['Property/Casualty Insurance']],
  ['life-insurance', 'Lebensversicherung & Rente', /\b((?:life|universal life|term life|whole life|disability|supplemental) (?:insurance|products)|annuit(?:y|ies)|retirement (?:plans?|products|solutions|services)|pension\w*|Lebensversicherung\w*|Altersvorsorge)\b/gi, 0.85, ['Life/Health Insurance']],
  ['reinsurance', 'Rückversicherung', /\b(reinsur\w+|catastrophe (?:risk|bonds?)|Rückversicher\w*)\b/gi, 1.2],
  ['insurance-broker', 'Versicherungsvermittlung', /\b(insurance (?:broker\w*|agenc\w+|distribution|marketplace)|risk management (?:services|and insurance)|wholesale broker\w*)\b/gi, 1, ['Insurance Brokers/Services']],
  ['reit-retail', 'Einzelhandelsimmobilien', /\b(shopping (?:cent(?:er|re)s?|malls?)|premier shopping|(?:retail|grocery[- ]anchored) (?:propert\w+|real estate|cent(?:er|re)s|neighborhood|REIT)|grocery-anchored|outlet cent\w+|premium outlets|malls|Einkaufszentren)\b/gi, 1.15],
  ['reit-residential', 'Wohnimmobilien', /\b((?:multifamily|apartment|residential|single-family) (?:rental\w*|communit\w+|propert\w+|homes?|units|real estate|portfolio)|apartments?|manufactured (?:home|housing)|student housing|Wohn(?:ung\w*|immobilien))\b/gi, 0.95],
  ['reit-logistics', 'Logistikimmobilien', /\b((?:industrial|logistics|warehouse|distribution) (?:propert\w+|real estate|facilities|REIT|parks?)|self[- ]storage|Logistikimmobilien)\b/gi, 1],
  ['reit-office', 'Büroimmobilien', /\b(office(?: landlord|,? retail,?| (?:propert\w+|buildings?|space|portfolio|real estate|assets))|commercial (?:propert\w+|real estate properties)|life science (?:propert\w+|real estate|campus\w*)|Büroimmobilien|Gewerbeimmobilien)\b/gi, 1],
  ['reit-health', 'Gesundheitsimmobilien', /\b(real estate for healthcare|(?:health ?care|medical|senior) (?:propert\w+|real estate|office|housing|facilities REIT)|real estate for healthcare)\b/gi, 1.05],
  ['real-estate-services', 'Immobiliendienste', /\b(real estate (?:services|brokerage|brokers?|agents|marketplace|portals?|listings|advisory)|property (?:management|listings)|title insurance|Immobilien(?:portal|verwaltung|makler|dienst\w*))\b/gi, 0.95],
  ['homebuilding', 'Hausbau', /\b(home ?build\w+|(?:single-family|detached) homes|residential construction|construct\w* homes|Fertighäuser|Wohnungsbau)\b/gi, 1.05, ['Homebuilding']],

  /* Konsum */
  ['ev', 'Elektromobilität', /\b(electric (?:vehicles?|cars?|powertrain|drive\w*|trucks?|mobility)|EVs?|BEVs?|hybrid vehicles?|e-mobility|electrification|Elektro(?:autos?|mobilität|fahrzeuge?))\b/g, 1.05],
  ['cars', 'Pkw-Hersteller', /\b((?:manufactur\w+|develops)[^.;]{0,40}(?:automobiles|cars|vehicles)|(?:passenger|luxury|premium|sports) (?:cars?|vehicles?)|sedans|sport utility vehicles|SUVs|pick-?up trucks|Pkw|Automobile?|Sportwagen)\b/g, 0.8, ['Motor Vehicles']],
  ['auto-parts', 'Autozulieferer', /\b(auto(?:motive|mobile)? (?:parts?|components?|suppl\w+|systems|aftermarket|industry)|powertrain|chassis|brak(?:es?|ing)|seating|(?:drive|exhaust) systems?|driver assistance|autonomous driving|ADAS|Automobilzuliefer\w*|Zulieferer)\b/gi, 0.85, ['Auto Parts: OEM']],
  ['tires', 'Reifen', /\b(ti?yres?|tires|Reifen)\b/gi, 1.15],
  ['car-dealer', 'Autohandel & Vermietung', /\b((?:used|new|pre-owned) (?:cars?|vehicles?|and used)|dealerships?|car rental|vehicle (?:rental|leasing|auctions?|remarketing|marketplace)|automotive retailer|Autovermietung|Gebrauchtwagen)\b/gi, 0.95],
  ['autonomous', 'Autonomes Fahren', /\b(autonomous (?:driving|vehicles?|trucks?|mobility)|self-driving|robotaxis?|autonomes Fahren)\b/gi, 1.45],
  ['apparel', 'Mode & Bekleidung', /\b(apparel|clothing|fashion|denim|jeans|outerwear|lingerie|Bekleidung|Mode(?:marke\w*|unternehmen|konzern|kette)?)\b/g, 0.8, ['Apparel/Footwear', 'Apparel/Footwear Retail']],
  ['footwear', 'Schuhe', /\b(footwear|shoes|sneakers|sandals|boots|Schuhe?)\b/gi, 0.95],
  ['sportswear', 'Sport & Outdoor', /\b(sport(?:s|ing)? (?:goods|wear|equipment|apparel)|athletic (?:footwear|apparel|wear|shoes|equipment)|outdoor (?:recreation\w*|products|equipment|gear|apparel)|golf|fitness|bicycles?|camping|Sportartikel\w*)\b/gi, 0.9],
  ['luxury', 'Luxus & Schmuck', /\b(luxury (?:goods|brand\w*|products|fashion|accessories|retail)|jewel(?:le)?ry|watches|handbags|leather goods|diamonds?|Schmuck|Luxus\w*)\b/gi, 0.95],
  ['beauty', 'Kosmetik & Körperpflege', /\b(cosmetics?|beauty|skin ?care|hair ?care|fragrances?|personal care|make-?up|perfumes?|oral care|Kosmetik\w*|Körperpflege|Parfüm\w*)\b/gi, 0.9, []],
  ['household', 'Haushaltsprodukte', /\b(household (?:products|cleaning|and personal)|(?:home|laundry|fabric|surface) care|cleaning products|detergents?|diapers|(?:facial|bath|toilet) tissues?|paper towels|Waschmittel|Haushalts\w+)\b/gi, 0.95],
  ['furniture', 'Möbel & Wohnen', /\b(furniture|home (?:furnishings?|décor|decor|goods)|mattress\w*|kitchenware|housewares|appliances|cookware|Möbel\w*|Haushaltsgeräte|Küchen\w*)\b/gi, 0.85, ['Home Furnishings']],
  ['diy', 'Baumarkt & Heimwerken', /\b(home improvement|do-it-yourself|DIY|lumber|hardware stores?|power tools|hand tools|flooring|lawn and garden|Baumärkte?|Heimwerker\w*)\b/gi, 0.95, ['Home Improvement Chains']],
  ['grocery', 'Lebensmittelhandel', /\b(supermarkets?|grocer(?:y|ies)(?![- ]anchored)|hypermarkets?|convenience stores?|food retail\w*|warehouse clubs?|Supermärkte?|Lebensmittel(?:handel|einzelhandel)|Discounter)\b/gi, 0.7, ['Food Retail']],
  ['discount', 'Discounter & Kaufhäuser', /\b(discount (?:stores?|retail\w*|variety)|off-price|department stores?|membership warehouses?|general merchandise|variety stores?|dollar stores?|Warenhäuser)\b/gi, 0.8, ['Discount Stores', 'Department Stores']],
  ['meal-kits', 'Essenslieferung', /\b(food delivery|meal[- ]kits?|online food|restaurant delivery|local commerce|quick commerce|Essenslieferung|Lieferdienst\w*|Kochbox\w*)\b/gi, 1.35],
  ['restaurants', 'Restaurants & Cafés', /\b(restaurants?|coffeehouses?|cafes?|coffee ?(?:shops|houses)|quick[- ]service|drive-thru|Gastronomie)\b/gi, 0.65, ['Restaurants']],
  ['snacks', 'Snacks & Süßwaren', /\b(snacks?|confectioner\w*|chocolates?|candy|biscuits?|crackers|gum|chips(?=,| and)(?=.{0,60}(?:snack|food|pretzel))|Süßwaren|Schokolade)\b/gi, 0.95],
  ['packaged-food', 'Verpackte Lebensmittel', /\b(packaged foods?|frozen (?:foods?|meals|potato\w*)|cereals?|soups?|sauces?|dairy|cheese|meat|poultry|beef|pork|seafood|baked goods|bakery|fresh (?:foods?|fruits?|produce)|fruits? and vegetables|spices|pasta|rice(?= and| business|,)|ice cream|frozen desserts?|food(?: and food-related)? products|Lebensmittel(?!handel|einzelhandel)|Zucker)\b/gi, 0.7],
  ['nutrition', 'Ernährung & Supplements', /\b(nutrition(?:al)?(?: products| supplements)?|dietary supplements?|vitamins?|protein (?:bars|powders?|shakes)|wellness|plant-based|Nahrungsergänzung\w*)\b/gi, 0.8],
  ['soft-drinks', 'Getränke (alkoholfrei)', /\b((?:energy|soft|sports|carbonated|sparkling) drinks?|non-?alcoholic|bottled water|juices?|coffee|teas?|beverages?|Erfrischungsgetränke|Kaffee)\b/gi, 0.75, ['Beverages: Non-Alcoholic']],
  ['alcohol', 'Alkoholische Getränke', /\b(beers?|wines?|spirits|whisk(?:e)?y|vodka|tequila|champagne|alcoholic beverages|brew\w+|Bier\w*|Wein|Sekt|Spirituosen)\b/g, 0.95, ['Beverages: Alcoholic']],
  ['tobacco', 'Tabak & Nikotin', /\b(tobacco|cigarettes?|cigars?|nicotine|vap(?:e|ing|or products)|snus|Tabak\w*|Zigaretten)\b/gi, 1.1, ['Tobacco']],
  ['cannabis', 'Cannabis', /\b(cannabis|marijuana|hemp|CBD)\b/gi, 1.4],
  ['toys', 'Spielwaren & Sammler', /\b(toys?|collectibles?|trading cards|dolls|board games|Spielwaren|Spielzeug)\b/gi, 1],
  ['casino', 'Glücksspiel & Sportwetten', /\b(casinos?|gambling|gaming (?:entertainment|company|properties|operations)|sports ?(?:betting|book\w*)|iGaming|slot machines?|lotter(?:y|ies)|wagering|Glücksspiel\w*|Sportwetten|Lotterie\w*)\b/gi, 1.15, ['Casinos/Gaming']],
  ['mobility', 'Mobilitätsdienste', /\b(ride[- ]?(?:sharing|hailing)|ridesharing|mobility (?:services|solutions|platform)|transit (?:networks?|systems?|agencies)|car[- ]sharing|scooters?|Mobilitätsdienst\w*)\b/gi, 1.2],
  ['travel', 'Reisen & Buchung', /\b(online travel|travel (?:services|agenc\w+|products|booking|platform)|vacation (?:rentals?|ownership)|tour operat\w+|package (?:tours|holidays)|accommodations? (?:reservations?|booking)|timeshares?|Reise\w*|Touristik)\b/gi, 1.05],
  ['hotels', 'Hotels & Resorts', /\b(hotels?|resorts?|lodging|motels|theme parks?|ski (?:resorts?|areas)|Hotels)\b/gi, 0.75, ['Hotels/Resorts/Cruise lines']],
  ['cruises', 'Kreuzfahrten', /\b(cruises?|cruise (?:lines?|ships?)|Kreuzfahrt\w*)\b/gi, 1.3],

  /* Transport und Handel */
  ['parcel', 'Paket & Logistik', /\b(package delivery|parcels?|express (?:delivery|transportation|shipping)|(?:contract )?logistics|supply chain (?:solutions|services)|fulfil\w+|freight (?:forwarding|brokerage|transportation)|warehousing|last[- ]mile|mail|Logistik|Spedition|Paket\w*)\b/gi, 0.85, ['Air Freight/Couriers']],
  ['trucking', 'Lkw-Transport', /\b(truckload|less-than-truckload|LTL|trucking|drayage|intermodal)\b/gi, 1, ['Trucking']],
  ['rail', 'Bahn & Schiene', /\b(rail(?:road|way|cars?)?s?|locomotives?|trains?(?!ing)|rolling stock|Bahn\w*|Schienen\w*|Züge)\b/gi, 0.95, ['Railroads']],
  ['shipping', 'Schifffahrt', /\b(container (?:ships?|shipping|liner|terminals?)|containerships?|drybulk|(?:dry bulk|bulk) (?:carriers?|vessels?|cargo)|tankers?|vessels|seaborne|marine transportation|shipping (?:company|services|lines)|Reederei|Schifffahrt)\b/gi, 1, ['Marine Shipping']],
  ['shipbuilding', 'Schiffbau', /\b(ship ?(?:building|builder|yards?)|submarines?|yachts?|boats?|Werft\w*|Schiffbau)\b/gi, 1.15],
  ['airports', 'Flughäfen & Maut', /\b(airports? (?:operat\w+|manage\w+|services|concession\w*)|operat\w+[^.;]{0,30}airports?|toll roads?|motorways?|Flughafen\w*|Flughäfen|Maut)\b/gi, 1.1],
  ['wholesale', 'Industriegroßhandel', /\b((?:industrial|wholesale|foodservice|electronics?|specialty|electrical) distribut\w+|wholesale distribut\w+|distributor of|maintenance,? repair,? and (?:operat\w+|overhaul)|MRO|fasteners|Großhandel\w*)\b/g, 0.8, ['Wholesale Distributors']],

  /* Ergänzt 29.12.2026: Geschäftsfelder, die im Katalog fehlten */
  ['telecom', 'Festnetz & Telekom', /\b(telecommunications?(?: and information technology(?: \(IT\))?)? (?:services|provider|company|operator)|(?:fixed|fixed-line|landline)(?:[ -]line)?(?: and mobile)? (?:telephony|telephone|voice|network)|voice, (?:data|broadband)|Telekommunikation\w*|Festnetz\w*)\b/gi, 0.95, ['Major Telecommunications', 'Specialty Telecommunications']],
  ['energy-networks', 'Strom- & Gasnetze', /\b((?:power|electricity|energy)(?: and gas)? (?:distribution )?(?:networks?|grids?)|energy networks|distribution networks?|Energienetze|Stromnetz\w*)\b/gi, 1.1],
  ['hearing', 'Hörgeräte', /\b(hearing (?:aids?|healthcare|implants?|instruments|care|loss)|Hörgeräte)\b/gi, 1.4],
  ['debt-collection', 'Forderungsmanagement', /\b(debt (?:recovery|collection|purchas\w+|solutions)|(?:non-performing|defaulted|unsecured) (?:loans|consumer)|portfolios of defaulted|receivables management|Inkasso)\b/gi, 1.3],
  ['prisons', 'Haft & Sicherheitseinrichtungen', /\b(correction(?:al|s)|detention|reentry (?:facilities|centers)|secure facilities|prisons?)\b/gi, 1.4],
  ['aquaculture', 'Fischzucht', /\b(aquaculture|salmon|fish farm\w*|fish feed|trout|Lachs\w*)\b/gi, 1.4],
  ['classifieds', 'Kleinanzeigen & Vergleichsportale', /\b(classifieds?(?: portals?| platforms?)?|price comparison|comparison (?:services|websites?)|lead generation|Kleinanzeigen)\b/gi, 1.2],
  ['jobs', 'Stellenmärkte & Freelancer', /\b((?:job|jobs|talent|work|employment) marketplace|job (?:board|seekers|search)|freelanc\w+|independent (?:professionals|talent))\b/gi, 1.3],
  ['appliances', 'Haushaltsgeräte', /\b((?:kitchen|home|household|small|domestic) appliances|vacuum(?: cleaner)?s?|home cleaning)\b/gi, 1.05],
  ['geo-3d', '3D- & Spiele-Technik', /\b(real-?time (?:3D|2D)|(?:2D and )?3D (?:content|development)|game engine|augmented and virtual reality)\b/gi, 1.3],
  ['app-marketing', 'App-Vermarktung', /\b(mobile app (?:developers|ecosystem)|monetiz\w+ (?:of )?(?:their )?apps?|app (?:discovery|advertis\w+))\b/gi, 1.3],
  ['scm-software', 'Logistik-Software', /\b(supply chain (?:management|commerce|execution|planning)(?: (?:software|solutions|applications))?|(?:warehouse|transportation|inventory) management (?:systems?|software|solutions))\b/gi, 1.05],
  ['domains', 'Domains & Webadressen', /\b(domain names?(?: registry| registration| registrar)?)\b/gi, 1.3],
  ['records', 'Akten- & Datenlagerung', /\b((?:records|information) (?:storage|management services)|storage and information management|document storage|shredding)\b/gi, 1.2],
  ['atm', 'Geldautomaten & Kassen', /\b(ATMs?|automated teller|self-checkout|point[- ]of[- ]sale (?:terminals|systems|solutions)|Geldautomaten)\b/g, 1.3],
  ['water-tech', 'Wassertechnik', /\b(water (?:management solutions|quality|analytics|solutions|metering|technolog\w+))\b/gi, 1.1],
  ['transit', 'Nahverkehr', /\b(public transport(?:ation)?|public transit|bus(?:es)? and (?:coach|rail)|coach services|intelligent transportation|Nahverkehr)\b/gi, 1.2],
  ['synbio', 'Synthetische Biologie', /\b(synthetic (?:DNA|biology)|DNA synthesis)\b/gi, 1.5],
  ['gastro', 'Magen-Darm', /\b(gastrointestinal|irritable bowel|GI (?:diseases|products|disorders)|gastroenterolog\w+)\b/gi, 1.25],
  ['background-check', 'Personalprüfung', /\b(background (?:checks?|screening)|(?:employment|pre-employment) screening|solutions for screening)\b/gi, 1.4],
  ['mobility-data', 'Fahrzeugdaten', /\b(mobility intelligence|vehicle (?:history|data|lifecycle)|CARFAX)\b/gi, 1.3],
  ['cinema', 'Kino', /\b(cinematic|cinemas?|movie theat(?:er|re)s?|theat(?:er|re) systems?|Kinos?)\b/gi, 1.2],
  ['search-discovery', 'Bilder- & Ideensuche', /\b(visual discovery|visual (?:search|recommendations))\b/gi, 1.4],
  ['office-school', 'Büro- & Schulbedarf', /\b(school,? (?:technology,? )?and office products|office (?:products|supplies)|school supplies|stationery)\b/gi, 1.2],
  ['car-care', 'Autopflege & Schmierstoffe', /\b((?:engine|automotive) (?:and automotive )?maintenance|oil changes?|quick lubes?|motor oils?|engine oils?)\b/gi, 1.25],
  ['p2p-lending', 'Online-Kredite', /\b((?:online|digital|peer-to-peer) lending|lending platforms?|small business loans)\b/gi, 1.2],
  ['re-investment', 'Immobilieninvestment', /\b(real estate (?:market|investments?(?! trust)|investment manager|portfolio)|property (?:investment|development)|(?:owns|owning|manages) (?:and \w+ )?(?:real estate|properties)|develops?[^.;]{0,40}real estate|Immobilieninvest\w*)\b/gi, 0.9],
  ['data-interconnect', 'Netzknoten & Rechenzentren', /\b(digital infrastructure|interconnection|interconnect the)\b/gi, 1.2],
  ['research-advisory', 'Marktforschung & Analyse', /\b(research and advisory|market research|advisory company|objective insights)\b/gi, 1.2],
];

export const FOCUS_THEMES = T.map(([key, label, re, w, same = [], over = []]) => ({ key, label, re, w, same, over }));

const MAX = 3;
const MIN_SCORE = 0.9;      // schwächer belegte Themen nie anzeigen
const REL_MIN = 0.36;       // Anteil am stärksten Thema, darunter gilt es als Randnotiz

// Sätze ohne Aussage zum Geschäft.
const NOISE = /\b(formerly known|changed its name|was (?:founded|incorporated|established)|is (?:headquartered|based) in|headquarters|(?:strategic|collaboration|license|licen[cs]ing|partnership|research) (?:\w+ )?(?:agreements?|collaborations?|partnerships?|alliances?)|collaborat\w+ with|subsidiary of|wurde .{0,40}gegründet|Hauptsitz|Sitz in)\b/i;
const ABBR = /(?:^|[\s(])(?:Inc|Corp|Co|Ltd|plc|Plc|PLC|LLC|L\.P|N\.V|S\.A|U\.S|U\.K|St|No|vs|e\.g|i\.e|z\.B|Mr|Dr|[A-Z])\.$/;

function sentences(text) {
  const out = [];
  let from = 0;
  const re = /[.!?](?=\s+["'“(]?[A-ZÄÖÜ0-9])/g;
  for (let m; (m = re.exec(text));) {
    if (ABBR.test(text.slice(Math.max(0, m.index - 8), m.index + 1))) continue;
    out.push(text.slice(from, m.index + 1).trim());
    from = m.index + 1;
  }
  out.push(text.slice(from).trim());
  return out.filter(Boolean);
}

// Vertriebswege und Kundenbranchen beschreiben nicht das eigene Geschäft (gilt nicht für den ersten Satz).
const CHANNEL = /\b(?:sells?|markets?|distributes?|offers?|provides?)\b[^.;]{0,60}\b(?:products|services|solutions|brands|software|platform)\b[^.;]{0,60}\b(?:through|via)\b|^(?:It|The company|The firm)\b[^.;]{0,25}\bserves\b|\bcustomers include\b|\bto customers in the\b/i;

// Wofür die Produkte genutzt werden und wo sie im Regal stehen, sagt nichts über das eigene Geschäft (nur ab dem zweiten Satz).
const USE = /\b(?:(?:for|in) (?:the )?use (?:in|by|as)|used (?:in|for|by|to|as)|serv(?:es|ing)|sold (?:to|through|in|by|under)|(?:sells?|distributes?|markets?)[^.;]{0,50}?\b(?:to|through) |customers (?:in|include|such as|comprise)|applications (?:in|such as|include)|to (?:the )?(?:[\w-]+,? ){0,3}(?:industries|markets|customers|retailers|wholesalers|distributors)|for (?:the )?(?:[\w-]+,? (?:and )?){1,8}(?:industries|markets|sectors|customers|end markets))[^.;]*/gi;
// Themen, die zu einem Sektor nicht passen: Wortgleichheiten wie „bearing“ (Zinsen), „valve“ (Herzklappe), „diagnostic“ (Werkstatt). Ohne Sektor gilt nichts davon.
const MATERIAL = ['aluminum', 'copper', 'gold-silver', 'steel', 'mining', 'refining', 'oil-gas', 'lithium', 'rare-earth', 'machinery', 'pumps', 'heavy-equip', 'building-mat', 'coatings', 'plastics', 'packaging', 'trucks', 'hvac', 'industrial-gas'];
const CONSUMER = ['toys', 'furniture', 'apparel', 'footwear', 'sportswear', 'beauty', 'snacks', 'soft-drinks', 'packaged-food', 'grocery', 'discount', 'household', 'diy', 'luxury', 'tobacco', 'alcohol', 'appliances'];
const HEALTH = ['diagnostics', 'life-science-tools', 'hospitals', 'surgical', 'infectious', 'oncology', 'cardio', 'ortho', 'dental', 'patient-monitoring', 'neurology', 'nutrition', 'imaging', 'aesthetics', 'ophthalmology', 'obesity-diabetes', 'immunology', 'generics', 'small-molecule'];
const DIGITAL = ['servers', 'storage', 'saas', 'erp', 'crm', 'data-analytics', 'collaboration', 'fintech-software', 'blockchain', 'social', 'network-gear'];
const BANKING = ['retail-banking', 'commercial-lending', 'consumer-lending', 'mortgage', 'ib-trading', 'cards', 'wealth', 'private-equity'];
const VETO = {
  Finance: [...MATERIAL, ...CONSUMER, ...HEALTH, 'servers', 'storage', 'parcel', 'music-live', 'streaming', 'auto-parts', 'facility', 'adtech'],
  'Technology Services': [...MATERIAL, ...CONSUMER, ...HEALTH, 'servers', 'parcel', 'facility', 'reit-office', 'wholesale'],
  'Health Technology': [...MATERIAL, ...CONSUMER.filter((x) => x !== 'beauty'), 'servers', 'saas', 'photonics', 'schools', 'facility'], 'Health Services': [...MATERIAL, ...CONSUMER, 'servers', 'parcel'],
  'Retail Trade': [...MATERIAL, ...HEALTH, ...BANKING, 'servers'], Utilities: [...CONSUMER, ...HEALTH, 'adtech', 'oil-gas', 'wealth'],
  Transportation: [...CONSUMER, ...HEALTH, ...DIGITAL, 'steel', 'agri', 'auto-parts', 'building-mat', 'heavy-equip'], 'Consumer Services': [...MATERIAL, 'blockchain', 'servers'],
  'Producer Manufacturing': [...HEALTH, ...DIGITAL, 'music-live', 'restaurants'], 'Electronic Technology': [...CONSUMER, 'steel', 'mining', 'oil-gas', 'parcel', 'music-live', 'saas'],
  'Consumer Non-Durables': [...HEALTH.filter((x) => x !== 'nutrition'), ...DIGITAL, 'machinery', 'pumps', 'photonics', 'discount', 'grocery', 'parcel'], 'Consumer Durables': [...HEALTH, 'machinery', 'pumps', 'defense'],
  'Industrial Services': [...HEALTH, ...CONSUMER, ...DIGITAL], 'Non-Energy Minerals': [...HEALTH, ...CONSUMER, ...DIGITAL, 'display'], 'Process Industries': [...DIGITAL, 'sportswear', 'infectious', 'obesity-diabetes', 'diagnostics'],
  'Commercial Services': [...MATERIAL, ...CONSUMER, 'servers'], 'Distribution Services': ['machinery', 'aluminum', 'steel'], Communications: [...MATERIAL, ...CONSUMER, ...HEALTH, 'renewables', 'streaming'],
};

// Firmenname raus, damit „Gold.com“ oder „Steel Dynamics“ nicht über den Namen punkten.
function stripName(text, name) {
  const n = String(name ?? '').replace(/\b(Class [A-Z]|Sponsored|ADR|Depositary.*|Registered.*|Common.*)\b.*$/i, '')
    .replace(/[,.]?\s*\b(Inc|Corp|Corporation|Ltd|Limited|plc|AG|SE|Holdings?|Company|Co|KGaA|N\.?V|S\.?A)\b\.?.*$/i, '').trim();
  if (n.length < 3) return text;
  return text.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' § ');
}

/** Alle belegten Themen mit Punkten und Fundstellen, stärkste zuerst (für Tests und Hypothesen). */
export function scoreThemes(description, { name = '', subSector = '', sector = '' } = {}) {
  const text = String(description ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const parts = sentences(stripName(text, name));
  // Der erste Satz zählt immer, auch wenn er nebenbei Sitz oder Gründung nennt.
  const use = parts.filter((s, i) => i === 0 || (!NOISE.test(s) && !CHANNEL.test(s))).map((s, i) => (i === 0 ? s : s.replace(USE, ' ')));
  const veto = new Set(VETO[sector] ?? []);
  const rows = [];
  for (const t of FOCUS_THEMES) {
    if (veto.has(t.key)) continue;
    const seen = new Map();     // gleiches Wort zählt abnehmend: 1, 1/2, 1/3 …
    let pts = 0, n = 0, early = false;
    use.forEach((s, i) => {
      const pos = i === 0 ? 4 : i === 1 ? 2.5 : i === 2 ? 1.5 : 1;
      for (const m of s.matchAll(t.re)) {
        const k = m[0].toLowerCase();
        const nth = (seen.get(k) ?? 0) + 1;
        seen.set(k, nth);
        pts += pos / nth;
        n++;
        if (i === 0 || (i === 1 && t.w >= 1)) early = true;
      }
    });
    if (!pts || (!early && n < 2)) continue;   // eine einzelne Nennung weiter hinten ist eine Randnotiz
    rows.push({ key: t.key, label: t.label, score: Math.sqrt(pts) * t.w * Math.sqrt(pts > 1 ? 1 + Math.log(pts) / 2 : 1), hits: [...seen.keys()], over: t.over, same: t.same.includes(subSector) });
  }
  return rows.sort((a, b) => b.score - a.score);
}

/**
 * Höchstens drei Schlagwörter zum Geschäftsschwerpunkt eines Kandidaten.
 * @returns {Array<{key:string, label:string, hits:string[]}>} leer ohne Profil oder ohne klare Belege
 */
export function businessFocus(c) {
  const d = c?.company_profile?.description;
  // Ohne geladenes Profil gelten die Schlüssel aus dem Firmentext (`biz.kw`, tools/company-lines).
  if (!d) return (c?.biz?.kw ?? []).map((k) => LABEL.get(k)).filter(Boolean);
  const memo = CACHE.get(c);
  if (memo && memo.d === d && memo.s === c.sub_sector && memo.x === c.sector) return memo.r;
  const all = scoreThemes(d, { name: c.name, subSector: c.sub_sector, sector: c.sector });
  const top = all[0]?.score ?? 0;
  const strong = all.filter((x) => x.score >= Math.max(MIN_SCORE, top * REL_MIN));
  const drop = new Set(strong.filter((x) => !x.same).slice(0, MAX).flatMap((x) => x.over));
  // Themen, die nur den Sub-Sektor wiederholen, füllen höchstens auf.
  const r = strong.filter((x) => !drop.has(x.key)).sort((a, b) => a.same - b.same || b.score - a.score).slice(0, MAX).map(({ key, label, hits }) => ({ key, label, hits }));
  CACHE.set(c, { d, s: c.sub_sector, x: c.sector, r });
  return r;
}
const CACHE = new WeakMap();
const LABEL = new Map(FOCUS_THEMES.map(({ key, label }) => [key, { key, label, hits: [] }]));
