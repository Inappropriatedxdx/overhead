import { fix, step, type Lesson } from './write.ts'

export const CONNECTION: Lesson[] = [
  {
    id: 'bufferbloat', topic: 'connection', minutes: 20, words: 'ping spikes picchi lag download streaming bufferbloat router qos sqm qualcuno scarica famiglia',
    title: ['Ping jumps when someone downloads', 'Il ping sale quando qualcuno scarica'], gain: ['Your ping stays calm even when the house is online.', 'Il ping resta calmo anche con tutta la casa collegata.'],
    steps: [
      step('Prove it', 'Run this test with nothing else open. It measures the ping while the line is full. A or B: this is not your problem.', 'Verificalo', 'Fai questo test senza altro aperto. Misura il ping a linea piena. A o B: il problema non è questo.', 'https://www.waveform.com/tools/bufferbloat'),
      step('First, the free fix', 'Limit the speed of Steam, Epic Games and Battle.net in their download settings to about 70% of your line.', 'Prima la soluzione gratis', 'Nelle impostazioni di download di Steam, Epic Games e Battle.net limita la velocità a circa il 70% della linea.'),
      step('Look for SQM in the router', 'Open the router page and search for SQM, Smart Queue or QoS. FRITZ!Box: Internet, Filters, Prioritization.', 'Cerca SQM nel router', 'Apri la pagina del router e cerca SQM, Smart Queue o QoS. FRITZ!Box: Internet, Filtri, Priorità.'),
      step('Set 90% of your measured speed', 'For download and upload. The router then keeps the queue short itself. You lose a little speed.', 'Imposta il 90% della velocità misurata', 'In download e in upload. Così è il router a tenere corta la coda. Perdi un po’ di velocità.'),
      step('Test again', 'Not better? Lower it to 85%.', 'Rifai il test', 'Non è meglio? Scendi all’85%.'),
    ],
    help: [fix('My router has none of this', 'The routers of many providers do not. Limiting downloads on each PC does most of the work.', 'Il mio router non ha niente di simile', 'Quelli di molti operatori non ce l’hanno. Limitare i download su ogni PC fa gran parte del lavoro.')],
    source: ['OpenWrt', 'https://openwrt.org/docs/guide-user/network/traffic-shaping/sqm'],
  },
  {
    id: 'lan-speed', topic: 'connection', minutes: 5, words: 'cable ethernet cavo lan 100 mbps gigabit slow lento velocita rete',
    title: ['The cable is slower than it should be', 'Il cavo va più piano del dovuto'], gain: ['An old cable can hold a fast line at 100 Mbps.', 'Un cavo vecchio può tenere una linea veloce a 100 Mbps.'],
    steps: [
      step('Read the link speed', 'Open the properties of your Ethernet connection and look for Link speed. 1000/1000 is right, 100/100 is not.', 'Leggi la velocità di collegamento', 'Apri le proprietà della connessione Ethernet e cerca Velocità di collegamento. 1000/1000 va bene, 100/100 no.', 'ms-settings:network-status'),
      step('Try another cable', 'It should say Cat 5e or Cat 6. One bent contact is enough to drop to 100.', 'Prova un altro cavo', 'Deve dire Cat 5e o Cat 6. Basta un contatto piegato per scendere a 100.'),
      step('Try another port of the router', 'Some routers have only one or two fast ports.', 'Prova un’altra porta del router', 'Alcuni router hanno solo una o due porte veloci.'),
      step('Update the network driver', 'From the site of your mainboard or laptop, not from driver updater apps.', 'Aggiorna il driver di rete', 'Dal sito della scheda madre o del portatile, non da app che aggiornano i driver.'),
    ],
    help: [fix('Will this lower my ping?', 'No, a game needs very little speed. It helps with downloads, and a damaged cable can also lose packets.', 'Mi abbassa il ping?', 'No, a un gioco basta pochissima velocità. Aiuta con i download, e un cavo rovinato può anche perdere pacchetti.')],
  },
  {
    id: 'nat', topic: 'connection', minutes: 10, words: 'nat strict moderate type tipo aperto open upnp voice chat party voce amici connettere',
    title: ['Open the NAT', 'Aprire il NAT'], gain: ['For voice chat that fails and friends you cannot join.', 'Per chat vocali che non vanno e amici a cui non riesci a collegarti.'],
    steps: [
      step('See if you have the problem', 'Look at NAT type in the network settings of the game. Open or Moderate is fine: leave it.', 'Guarda se hai il problema', 'Cerca il tipo di NAT nelle impostazioni di rete del gioco. Aperto o Moderato va bene: lascia così.'),
      step('Turn on UPnP in the router', 'Usually under Network or NAT. Games then open what they need and close it afterwards.', 'Attiva UPnP nel router', 'Di solito sotto Rete o NAT. I giochi aprono quello che serve e poi lo chiudono.'),
      step('Restart router and PC', 'In this order.', 'Riavvia router e PC', 'In quest’ordine.'),
      step('Use only one router', 'Two in a row, such as the one from your provider and your own, cause this. Set the second to access point mode.', 'Usa un solo router', 'Due in fila, per esempio quello dell’operatore e il tuo, creano il problema. Metti il secondo in modalità access point.'),
      step('Ask your provider for a public address', 'Many mobile and fibre lines share one address among customers. Only the provider can change that.', 'Chiedi all’operatore un IP pubblico', 'Molte linee mobili e in fibra condividono un indirizzo tra più clienti. Può cambiarlo solo l’operatore.'),
    ],
    help: [fix('Should I put my PC in the DMZ?', 'No. It opens your PC to the whole internet to fix a small problem.', 'Metto il PC nella DMZ?', 'No. Apre il PC a tutta internet per risolvere un problema piccolo.')],
  },
  {
    id: 'dns', topic: 'connection', minutes: 5, words: 'dns 1.1.1.1 8.8.8.8 cloudflare google ping abbassare server',
    title: ['Change the DNS, and what it really does', 'Cambiare DNS, e cosa fa davvero'], gain: ['Sites and launchers can open faster. The ping in a match stays the same.', 'Siti e launcher possono aprirsi prima. Il ping in partita resta uguale.'],
    steps: [
      step('Know what it is for', 'DNS turns a name into an address, once, before you connect. During the match it does nothing.', 'Capisci a cosa serve', 'Il DNS trasforma un nome in un indirizzo, una volta, prima di collegarti. Durante la partita non fa nulla.'),
      step('Open your connection', 'Choose Ethernet or Wi-Fi, Properties, DNS server assignment, Edit.', 'Apri la connessione', 'Scegli Ethernet o Wi-Fi, Proprietà, Assegnazione server DNS, Modifica.', 'ms-settings:network-status'),
      step('Choose Manual and IPv4', 'Preferred 1.1.1.1 and alternate 1.0.0.1, or 8.8.8.8 and 8.8.4.4.', 'Scegli Manuale e IPv4', 'Preferito 1.1.1.1 e alternativo 1.0.0.1, oppure 8.8.8.8 e 8.8.4.4.'),
      step('To go back', 'Set the same line to Automatic (DHCP).', 'Per tornare indietro', 'Rimetti la stessa voce su Automatico (DHCP).'),
    ],
  },
]
