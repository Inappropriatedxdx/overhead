import { fix, step, type Lesson } from './write.ts'

export const SMOOTH: Lesson[] = [
  {
    id: 'stutter', topic: 'smooth', minutes: 15, words: 'stutter stuttering microstutter scatti scatta microscatti freeze blocca cali drops',
    title: ['Find where the stutter comes from', 'Trovare da dove vengono gli scatti'], gain: ['Each kind of stutter has its own cause. This order finds it fastest.', 'Ogni tipo di scatto ha la sua causa. Questo ordine la trova prima.'],
    steps: [
      step('Did you just update?', 'After a new driver or a game update, shaders are built again. Play three or four matches first. It passes by itself.', 'Hai appena aggiornato?', 'Dopo un nuovo driver o un aggiornamento del gioco gli shader si ricreano. Fai prima tre o quattro partite. Passa da solo.'),
      step('Does it happen in every game?', 'In one game only: repair that game and lower its textures. In all of them: go on.', 'Succede in tutti i giochi?', 'Solo in uno: ripara quel gioco e abbassa le texture. In tutti: vai avanti.'),
      step('Look at the memory', 'In Lab, Live, while you play. Above 90% Windows moves data to the disk, and you feel it.', 'Guarda la memoria', 'In Lab, Dal vivo, mentre giochi. Sopra il 90% Windows sposta dati sul disco, e si sente.'),
      step('Close overlays', 'Discord, Steam, NVIDIA, Xbox Game Bar. Turn them off one at a time and try.', 'Chiudi gli overlay', 'Discord, Steam, NVIDIA, Xbox Game Bar. Disattivali uno alla volta e prova.'),
      step('Lower the mouse to 1000 Hz', 'Mice at 4000 or 8000 Hz can make some games stutter when you turn.', 'Porta il mouse a 1000 Hz', 'I mouse a 4000 o 8000 Hz possono far scattare alcuni giochi quando ti giri.'),
      step('Cap the FPS', 'A little below your average. The PC gets room for the heavy moments.', 'Limita gli FPS', 'Poco sotto la tua media. Il PC ha margine per i momenti pesanti.'),
      step('Measure again', 'Turn on Measure FPS in Stats and compare the slowest 1%, not the average.', 'Misura di nuovo', 'Attiva Misura FPS in Statistiche e confronta l’1% più lento, non la media.'),
    ],
  },
  {
    id: 'gsync', topic: 'smooth', minutes: 10, words: 'gsync g-sync freesync vrr vsync tearing strappi variable refresh monitor sync latenza',
    title: ['Set up G-SYNC or FreeSync', 'Configurare G-SYNC o FreeSync'], gain: ['No torn picture and almost no added delay.', 'Niente immagine spezzata e quasi nessun ritardo in più.'],
    steps: [
      step('Turn it on in the monitor', 'In the menu of the monitor look for FreeSync, Adaptive-Sync or G-SYNC.', 'Attivalo nel monitor', 'Nel menu del monitor cerca FreeSync, Adaptive-Sync o G-SYNC.'),
      step('Turn it on in the driver', 'NVIDIA App: System, G-SYNC and Surround. AMD Software: Gaming, Display, AMD FreeSync.', 'Attivalo nel driver', 'NVIDIA App: Sistema, G-SYNC e Surround. AMD Software: Gaming, Schermo, AMD FreeSync.'),
      step('With NVIDIA, turn VSync on in the driver', 'NVIDIA App: Graphics, Program Settings, your game, Vertical Sync: On. Together with G-SYNC and a cap it only removes the last tearing.', 'Con NVIDIA, attiva VSync nel driver', 'NVIDIA App: Grafica, Impostazioni programma, il gioco, Sincronizzazione verticale: Attivata. Insieme a G-SYNC e a un limite toglie solo l’ultimo tearing.'),
      step('Turn VSync off in the game', 'Off for triple buffering too.', 'Disattiva VSync nel gioco', 'Disattiva anche il triplo buffering.'),
      step('Cap at least 3 FPS below the screen', '141 on a 144 Hz monitor, 237 on 240 Hz. With Reflex on, the cap is set for you.', 'Limita almeno 3 FPS sotto lo schermo', '141 su un monitor a 144 Hz, 237 su 240 Hz. Con Reflex attivo il limite si imposta da solo.'),
    ],
    help: [
      fix('The screen flickers', 'It happens on some panels when the FPS jump a lot. Cap lower, or turn it off in that game.', 'Lo schermo sfarfalla', 'Su alcuni pannelli succede quando gli FPS saltano molto. Metti un limite più basso o disattivalo in quel gioco.'),
      fix('I always have far more FPS than Hz', 'In VALORANT or Counter-Strike many prefer it off and no cap. It is a matter of taste: try both.', 'Ho sempre molti più FPS che Hz', 'In VALORANT o Counter-Strike molti lo preferiscono spento e senza limite. È questione di gusto: prova entrambi.'),
    ],
    source: ['Blur Busters', 'https://www.blurbusters.com/gsync/gsync101-input-lag-tests-and-settings/14/'],
  },
  {
    id: 'fps-cap', topic: 'smooth', minutes: 5, words: 'cap limit fps limite limitare frame rate limiter bloccare calore rumore',
    title: ['Choose the right FPS limit', 'Scegliere il limite di FPS giusto'], gain: ['Steady frames, a cooler PC and less delay when the card is full.', 'Fotogrammi regolari, PC più fresco e meno ritardo quando la scheda è al massimo.'],
    steps: [
      step('Find your real average', 'Turn on Measure FPS in Stats and play a few matches.', 'Trova la tua media reale', 'Attiva Misura FPS in Statistiche e gioca qualche partita.'),
      step('With G-SYNC or FreeSync', 'Set it at least 3 below the Hz of the monitor.', 'Con G-SYNC o FreeSync', 'Mettilo almeno 3 sotto gli Hz del monitor.'),
      step('Without it', 'A little below your average, so you hold it even in fights.', 'Senza', 'Poco sotto la media, così lo tieni anche negli scontri.'),
      step('Use the limit inside the game', 'It adds the least delay. Use the one of the driver only if the game has none.', 'Usa il limite dentro il gioco', 'È quello che aggiunge meno ritardo. Usa quello del driver solo se il gioco non ce l’ha.'),
      step('Cap menus and background too', 'Many games have a second limit for them. 60 and 30 are plenty.', 'Limita anche menu e background', 'Molti giochi hanno un secondo limite per questi. 60 e 30 bastano.'),
    ],
  },
  {
    id: 'bottleneck', topic: 'smooth', minutes: 10, words: 'bottleneck collo bottiglia limit cpu gpu upgrade cambiare comprare scheda video processore',
    title: ['Find out what holds your FPS back', 'Capire cosa limita i tuoi FPS'], gain: ['So you change the right setting, or buy the right part.', 'Così cambi l’impostazione giusta, o compri il pezzo giusto.'],
    steps: [
      step('Take off every limit', 'VSync off and no FPS cap, just for this test.', 'Togli ogni limite', 'VSync spento e nessun limite FPS, solo per questa prova.'),
      step('Play and read the card load', 'In Lab, Live, on a second screen or right after you leave the game with Alt Tab.', 'Gioca e leggi il carico della scheda', 'In Lab, Dal vivo, su un secondo schermo o subito dopo essere uscito con Alt Tab.'),
      step('Around 97 to 99%: the card', 'Lower shadows, effects and resolution, or use DLSS or FSR. These help now.', 'Circa 97-99%: la scheda video', 'Abbassa ombre, effetti e risoluzione, o usa DLSS o FSR. Qui aiutano.'),
      step('Clearly below: CPU or memory', 'Lower view distance, crowds and physics. Check the memory speed. A new card would change little.', 'Molto sotto: CPU o memoria', 'Abbassa distanza visiva, folla e fisica. Controlla la velocità della RAM. Una scheda nuova cambierebbe poco.'),
      step('Prove it', 'Set the lowest resolution for a minute. FPS rise a lot: it was the card. They stay: it is the CPU.', 'Prova del nove', 'Metti la risoluzione minima per un minuto. Se gli FPS salgono molto era la scheda. Se restano uguali è la CPU.'),
    ],
  },
  {
    id: 'upscaling', topic: 'smooth', minutes: 5, words: 'dlss fsr xess upscaling frame generation generazione fotogrammi quality performance qualita',
    title: ['DLSS, FSR and frame generation', 'DLSS, FSR e generazione di fotogrammi'], gain: ['More FPS when the graphics card is the limit.', 'Più FPS quando il limite è la scheda video.'],
    steps: [
      step('Pick the one for your card', 'NVIDIA RTX: DLSS. AMD: FSR. Intel Arc: XeSS. FSR and XeSS also run on other cards.', 'Scegli quello della tua scheda', 'NVIDIA RTX: DLSS. AMD: FSR. Intel Arc: XeSS. FSR e XeSS vanno anche su altre schede.'),
      step('Start with Quality', 'At 1080p stay there: the lower modes look blurry. At 1440p Balanced is fine, at 4K Performance too.', 'Parti da Qualità', 'A 1080p resta lì: le modalità più basse sono sfocate. A 1440p va bene Bilanciato, a 4K anche Prestazioni.'),
      step('Keep frame generation for slow games', 'It makes motion smoother, but your clicks do not get faster. Leave it off in shooters.', 'Tieni la generazione per i giochi tranquilli', 'Rende il movimento più fluido, ma i tuoi clic non diventano più veloci. Negli sparatutto lasciala spenta.'),
      step('Have 60 FPS before you turn it on', 'From a lower base it feels sluggish.', 'Parti da almeno 60 FPS', 'Da una base più bassa i comandi sembrano molli.'),
      step('Skip it when the CPU is the limit', 'Upscaling changes nothing then.', 'Saltalo se il limite è la CPU', 'In quel caso l’upscaling non cambia nulla.'),
    ],
  },
  {
    id: 'driver-clean', topic: 'smooth', minutes: 20, words: 'driver clean install ddu reinstall reinstallare pulita nvidia amd geforce radeon black screen schermo nero',
    title: ['Reinstall the graphics driver cleanly', 'Reinstallare il driver video da zero'], gain: ['For crashes, black screens or odd drops after an update. Not needed when all is well.', 'Per crash, schermate nere o cali strani dopo un aggiornamento. Se va tutto bene non serve.'],
    steps: [
      step('Download the driver first', 'Only from nvidia.com, amd.com or intel.com. You may be without a good picture for a few minutes.', 'Prima scarica il driver', 'Solo da nvidia.com, amd.com o intel.com. Per qualche minuto l’immagine può essere brutta.'),
      step('Write down your settings', 'A clean install puts the driver panel back to default.', 'Segna le tue impostazioni', 'Un’installazione pulita riporta il pannello del driver ai valori iniziali.'),
      step('NVIDIA', 'Start the installer, choose Custom, then tick Perform a clean installation.', 'NVIDIA', 'Avvia l’installer, scegli Personalizzata, poi spunta Esegui installazione pulita.'),
      step('AMD', 'Run the AMD Cleanup Utility, let it restart in safe mode, then install the new driver. It can take 20 minutes.', 'AMD', 'Avvia AMD Cleanup Utility, lascia che riavvii in modalità provvisoria, poi installa il nuovo driver. Può metterci 20 minuti.', 'https://www.amd.com/cleanuninstall'),
      step('Restart', 'Then set the refresh rate again if Windows changed it.', 'Riavvia', 'Poi reimposta la frequenza dello schermo se Windows l’ha cambiata.'),
      step('Give it a few matches', 'All games build their shaders again, so the first ones stutter.', 'Dagli qualche partita', 'Tutti i giochi ricreano gli shader, quindi le prime scattano.'),
    ],
    help: [fix('It is worse than before', 'Install the version you had. Both makers keep the old ones on their site.', 'Va peggio di prima', 'Installa la versione che avevi. Entrambi i produttori tengono le vecchie sul sito.')],
    source: ['AMD', 'https://www.amd.com/cleanuninstall'],
  },
  {
    id: 'nvidia-panel', topic: 'smooth', minutes: 5, words: 'nvidia app control panel pannello controllo low latency bassa latenza settings impostazioni geforce',
    title: ['The NVIDIA settings that matter', 'Le impostazioni NVIDIA che contano'], gain: ['Three are worth a change. The rest is fine as it is.', 'Tre meritano una modifica. Il resto va bene così.'],
    steps: [
      step('Open the NVIDIA App', 'Graphics, Program Settings, then your game. Changes for one game are easier to undo than global ones.', 'Apri NVIDIA App', 'Grafica, Impostazioni programma, poi il gioco. Le modifiche per un solo gioco si annullano più facilmente.'),
      step('Low Latency Mode: On', 'Only for games without Reflex. If a game has Reflex, that one wins.', 'Modalità bassa latenza: Attivata', 'Solo per i giochi senza Reflex. Se un gioco ha Reflex, conta quello.'),
      step('Power management: Prefer maximum performance', 'Only for games where the clock of the card keeps dropping. It uses more power.', 'Risparmio energia: Preferisci prestazioni massime', 'Solo per i giochi in cui la frequenza della scheda continua a scendere. Consuma di più.'),
      step('Max Frame Rate', 'Use it when the game has no limit of its own.', 'Frequenza fotogrammi massima', 'Usala quando il gioco non ha un suo limite.'),
      step('Turn the overlay off if you do not record', 'NVIDIA App, Settings, Overlay. One less thing on top of your games.', 'Spegni l’overlay se non registri', 'NVIDIA App, Impostazioni, Overlay. Una cosa in meno sopra i giochi.'),
    ],
    help: [fix('Something looks wrong', 'Press Restore on the same page. The driver goes back to its own values.', 'Qualcosa non va', 'Premi Ripristina nella stessa pagina. Il driver torna ai suoi valori.')],
  },
  {
    id: 'amd-panel', topic: 'smooth', minutes: 5, words: 'amd radeon software adrenalin anti-lag boost chill settings impostazioni enhanced sync',
    title: ['The AMD settings that matter', 'Le impostazioni AMD che contano'], gain: ['One to turn on, three to keep off in shooters.', 'Una da attivare, tre da tenere spente negli sparatutto.'],
    steps: [
      step('Open AMD Software', 'Gaming, Games, then your game. Changes stay with that game.', 'Apri AMD Software', 'Gaming, Giochi, poi il gioco. Le modifiche valgono solo per quello.'),
      step('Radeon Anti-Lag: on', 'It helps when the card is at full load.', 'Radeon Anti-Lag: attivo', 'Aiuta quando la scheda è al massimo.'),
      step('Radeon Boost: off', 'It lowers the resolution when you turn, exactly when you aim.', 'Radeon Boost: spento', 'Abbassa la risoluzione quando ti giri, proprio mentre miri.'),
      step('Radeon Chill: off', 'It lowers the FPS when you stand still. Good for a laptop, not for a shooter.', 'Radeon Chill: spento', 'Abbassa gli FPS quando stai fermo. Va bene su un portatile, non in uno sparatutto.'),
      step('Enhanced Sync: off', 'It can cause stutter. FreeSync does the job better.', 'Enhanced Sync: spento', 'Può causare scatti. FreeSync fa meglio lo stesso lavoro.'),
    ],
  },
  {
    id: 'laptop', topic: 'smooth', minutes: 10, words: 'laptop notebook portatile charger caricatore mux battery batteria integrated integrata hot caldo',
    title: ['Get the most from a gaming laptop', 'Ottenere il massimo da un portatile'], gain: ['On battery many laptops give less than half of their speed.', 'A batteria molti portatili danno meno di metà della loro velocità.'],
    steps: [
      step('Plug in its own charger', 'A small USB-C charger is often not enough for games.', 'Collega il suo caricatore', 'Un piccolo caricatore USB-C spesso non basta per giocare.'),
      step('Choose the fast mode of the maker', 'Armoury Crate, Vantage, MSI Center, Omen Hub: Performance or Turbo. Often there is a key for it.', 'Scegli la modalità veloce del produttore', 'Armoury Crate, Vantage, MSI Center, Omen Hub: Prestazioni o Turbo. Spesso c’è un tasto apposta.'),
      step('Make the game use the fast card', 'In Windows, choose the game and set High performance. Overhead can do it too, in the page of the game.', 'Fai usare al gioco la scheda veloce', 'In Windows scegli il gioco e imposta Prestazioni elevate. Lo fa anche Overhead, nella pagina del gioco.', 'ms-settings:display-advancedgraphics'),
      step('Look for a MUX switch', 'In the same app of the maker: Discrete GPU or Ultimate. The picture skips the slow card. It needs a restart and uses more battery.', 'Cerca lo switch MUX', 'Nella stessa app del produttore: GPU dedicata o Ultimate. L’immagine salta la scheda lenta. Serve un riavvio e consuma più batteria.'),
      step('Lift the back', 'Two centimetres are enough for much more air. Never play on a bed.', 'Alza il retro', 'Bastano due centimetri per far passare molta più aria. Mai giocare sul letto.'),
      step('Check the second stick of memory', 'Many laptops are sold with one. System, Check tells you.', 'Controlla il secondo banco di RAM', 'Molti portatili ne hanno uno solo. Te lo dice Sistema, Controllo.'),
    ],
    source: ['Microsoft', 'https://support.microsoft.com/en-us/topic/3f006843-2c7e-4ed0-9a5e-f9389e535952'],
  },
]
