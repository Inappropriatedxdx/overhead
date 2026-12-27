import { step, type Lesson } from './write.ts'

export const GEAR: Lesson[] = [
  {
    id: 'polling', topic: 'gear', minutes: 5, words: 'mouse polling rate 8000 4000 1000 hz stutter scatti frequenza razer logitech report',
    title: ['Mouse polling: how much is right', 'Polling del mouse: quanto metterne'], gain: ['Removes stutter that only shows when you turn quickly.', 'Toglie gli scatti che vedi solo quando ti giri in fretta.'],
    steps: [
      step('Try it on the spot', 'In a game, move the mouse fast in circles for ten seconds. Do the FPS drop only then? This is it.', 'Provalo subito', 'In gioco muovi il mouse veloce in cerchio per dieci secondi. Gli FPS calano solo allora? È questo.'),
      step('Open the app of your mouse', 'Synapse, G HUB, iCUE or a similar one. Look for Polling rate or Report rate.', 'Apri l’app del mouse', 'Synapse, G HUB, iCUE o simili. Cerca Polling rate o Report rate.'),
      step('Set 1000 Hz', 'That is one report each millisecond. Higher rates cost more CPU.', 'Imposta 1000 Hz', 'È un segnale ogni millisecondo. Valori più alti costano più CPU.'),
      step('Do the same for the keyboard', 'Some new ones also run at 8000 Hz.', 'Fai lo stesso con la tastiera', 'Alcune nuove vanno anche loro a 8000 Hz.'),
      step('Want more? Go up in steps', '2000, then 4000. Stop at the last one that stays smooth in your heaviest game.', 'Vuoi di più? Sali a passi', '2000, poi 4000. Fermati all’ultimo che resta fluido nel tuo gioco più pesante.'),
    ],
    source: ['Corsair', 'https://help.corsair.com/hc/en-us/articles/4405984374157-Higher-polling-rates-for-keyboards-and-mice'],
  },
  {
    id: 'aim', topic: 'gear', minutes: 5, words: 'mouse acceleration accelerazione dpi sensitivity sensibilita aim mira precision precisione puntatore',
    title: ['A mouse that always moves the same', 'Un mouse che si muove sempre uguale'], gain: ['The same hand movement gives the same turn, every time.', 'Lo stesso movimento della mano dà sempre lo stesso giro.'],
    steps: [
      step('Turn acceleration off', 'In System, Windows: Mouse acceleration off. Many shooters ignore it anyway, others do not.', 'Disattiva l’accelerazione', 'In Sistema, Windows: Accelerazione mouse disattivata. Molti sparatutto la ignorano già, altri no.'),
      step('Leave the Windows speed in the middle', 'The slider at 10. Other values can skip or double steps in games that use the Windows pointer.', 'Lascia la velocità di Windows al centro', 'Il cursore a 10. Altri valori possono saltare o raddoppiare passi nei giochi che usano il puntatore di Windows.', 'ms-settings:mousetouchpad'),
      step('Set 800 or 1600 DPI', 'In the app of the mouse. Then change the speed only inside each game.', 'Imposta 800 o 1600 DPI', 'Nell’app del mouse. Poi cambia la velocità solo dentro ogni gioco.'),
      step('Turn on raw input', 'If the game has the option, for example Raw Input Buffer in VALORANT.', 'Attiva il raw input', 'Se il gioco ha l’opzione, per esempio Buffer input grezzo in VALORANT.'),
      step('Keep it for two weeks', 'Changing sensitivity every day is worse than an imperfect one.', 'Tienilo per due settimane', 'Cambiare sensibilità ogni giorno è peggio di averne una imperfetta.'),
    ],
  },
  {
    id: 'monitor', topic: 'gear', minutes: 10, words: 'monitor overdrive ghosting scie response risposta 144 240 hz refresh rate blur sfocato schermo',
    title: ['Set up a gaming monitor', 'Impostare un monitor da gaming'], gain: ['Clearer motion with what you already own.', 'Movimento più nitido con quello che hai già.'],
    steps: [
      step('Use its full refresh rate', 'Choose the highest value in Windows, then the same in each game.', 'Usa tutta la sua frequenza', 'Scegli il valore più alto in Windows, poi lo stesso in ogni gioco.', 'ms-settings:display-advanced'),
      step('Use the right cable', 'DisplayPort, from the graphics card and not from the mainboard. Old HDMI cables stop at a lower rate.', 'Usa il cavo giusto', 'DisplayPort, dalla scheda video e non dalla scheda madre. I vecchi cavi HDMI si fermano prima.'),
      step('Set overdrive to the middle', 'It is called Overdrive, Response Time or Trace Free. The maximum often leaves bright trails behind moving things.', 'Metti l’overdrive a metà', 'Si chiama Overdrive, Response Time o Trace Free. Al massimo spesso lascia scie chiare dietro ciò che si muove.'),
      step('Judge it with your eyes', 'Look at the moving picture on this page while you change the level.', 'Giudicalo a occhio', 'Guarda l’immagine in movimento su questa pagina mentre cambi livello.', 'https://www.testufo.com/ghosting'),
      step('Turn off picture extras', 'Dynamic contrast, noise reduction and motion smoothing. On a TV, turn on Game mode.', 'Disattiva i miglioramenti immagine', 'Contrasto dinamico, riduzione rumore e fluidità del movimento. Su una TV attiva la modalità Gioco.'),
      step('Raise shadows in moderation', 'Black Equalizer or Shadow Boost helps in dark corners. Too much makes everything grey.', 'Schiarisci le ombre con misura', 'Black Equalizer o Shadow Boost aiuta negli angoli bui. Troppo rende tutto grigio.'),
    ],
  },
  {
    id: 'hdr', topic: 'gear', minutes: 10, words: 'hdr washed grey colors colori slavati spenti auto hdr calibration calibrazione',
    title: ['HDR looks washed out', 'L’HDR sembra slavato'], gain: ['Colours look right again, or you know why to leave it off.', 'I colori tornano giusti, o sai perché lasciarlo spento.'],
    steps: [
      step('Check what the monitor can do', 'HDR400 in the specs means very little HDR. On those screens it usually looks better off.', 'Controlla cosa può fare il monitor', 'HDR400 nelle specifiche vuol dire pochissimo HDR. Su quegli schermi di solito è meglio spento.'),
      step('Calibrate it', 'Get Windows HDR Calibration from the Microsoft Store and follow its three pictures.', 'Calibralo', 'Prendi Windows HDR Calibration dal Microsoft Store e segui le sue tre immagini.'),
      step('Set the brightness of normal content', 'In the HDR settings of Windows. It fixes a grey desktop.', 'Regola la luminosità dei contenuti normali', 'Nelle impostazioni HDR di Windows. Risolve il desktop grigio.', 'ms-settings:display'),
      step('Set it in the game too', 'Peak brightness should match your monitor, for example 600 or 1000.', 'Regolalo anche nel gioco', 'La luminosità massima deve essere quella del monitor, per esempio 600 o 1000.'),
      step('Turn it on only to play', 'Windows key + Alt + B turns HDR on and off.', 'Attivalo solo per giocare', 'Tasto Windows + Alt + B accende e spegne l’HDR.'),
    ],
  },
  {
    id: 'crackle', topic: 'gear', minutes: 15, words: 'audio sound crackle crackling popping gracchia scoppietta fruscio latency dpc latencymon suono',
    title: ['Sound crackles or cuts out', 'L’audio gracchia o salta'], gain: ['Often the same cause that gives you short freezes.', 'Spesso è la stessa causa dei piccoli blocchi.'],
    steps: [
      step('Try another output', 'Another USB port, or the plug on the back of the PC. If it stops, it was the port.', 'Prova un’altra uscita', 'Un’altra porta USB, o la presa sul retro del PC. Se smette, era la porta.'),
      step('Turn off audio enhancements', 'Choose your device and set Audio enhancements to Off.', 'Disattiva i miglioramenti audio', 'Scegli il dispositivo e metti Miglioramenti audio su Disattivato.', 'ms-settings:sound'),
      step('Use 48000 Hz', 'On the same page, Format: 24 bit, 48000 Hz. Very high values only add work.', 'Usa 48000 Hz', 'Nella stessa pagina, Formato: 24 bit, 48000 Hz. Valori molto alti aggiungono solo lavoro.'),
      step('Remove extra audio apps', 'Nahimic, Sonic Studio and voice changers sit between game and headset.', 'Togli le app audio in più', 'Nahimic, Sonic Studio e i voice changer si mettono tra gioco e cuffie.'),
      step('Find the driver', 'Run LatencyMon for ten minutes while it crackles. The Drivers tab shows which one takes too long. Update that one from its maker.', 'Trova il driver', 'Lascia aperto LatencyMon per dieci minuti mentre gracchia. La scheda Drivers mostra quale ci mette troppo. Aggiorna quello dal sito del produttore.', 'https://www.resplendence.com/latencymon'),
    ],
  },
  {
    id: 'bluetooth', topic: 'gear', minutes: 5, words: 'bluetooth headset cuffie cuffiette airpods audio brutto ovattato microfono delay ritardo',
    title: ['Bluetooth headphones sound awful in games', 'Cuffie Bluetooth: audio pessimo in gioco'], gain: ['Good sound comes back when the headset’s microphone is not used.', 'L’audio torna buono se non usi il microfono delle cuffie.'],
    steps: [
      step('Know the reason', 'When a game or Discord opens the headset microphone, Bluetooth switches to phone quality.', 'Capisci il motivo', 'Quando un gioco o Discord apre il microfono delle cuffie, il Bluetooth passa alla qualità da telefonata.'),
      step('Choose another microphone', 'The one of the webcam, the laptop or a small USB one. Set it in Windows as input.', 'Scegli un altro microfono', 'Quello della webcam, del portatile o uno piccolo USB. Impostalo in Windows come ingresso.', 'ms-settings:sound'),
      step('Choose it in Discord and in the game too', 'If only one of them uses the headset microphone, all sound gets worse.', 'Sceglilo anche in Discord e nel gioco', 'Se anche uno solo usa il microfono delle cuffie, tutto l’audio peggiora.'),
      step('Use the USB dongle, if you have one', 'Gaming headsets with their own dongle have neither this problem nor the delay.', 'Usa il ricevitore USB, se c’è', 'Le cuffie da gaming con ricevitore non hanno né questo problema né il ritardo.'),
      step('For shooters, use a cable', 'Bluetooth adds a delay you can hear: steps arrive late.', 'Negli sparatutto usa il cavo', 'Il Bluetooth aggiunge un ritardo che si sente: i passi arrivano tardi.'),
    ],
  },
  {
    id: 'discord', topic: 'gear', minutes: 5, words: 'discord overlay hardware acceleration accelerazione heavy pesante stream lag ram',
    title: ['Make Discord lighter', 'Alleggerire Discord'], gain: ['Helps on PCs with little memory or an older card.', 'Aiuta sui PC con poca memoria o una scheda vecchia.'],
    steps: [
      step('Turn the overlay off', 'User Settings, Game Overlay. It is drawn over each frame.', 'Disattiva l’overlay', 'Impostazioni utente, Overlay di gioco. Viene disegnato sopra ogni fotogramma.'),
      step('Try hardware acceleration both ways', 'User Settings, Advanced. Off frees the graphics card, on frees the CPU. Keep the one your weaker part needs.', 'Prova l’accelerazione hardware nei due modi', 'Impostazioni utente, Avanzate. Spenta libera la scheda video, accesa libera la CPU. Tieni quella che serve al pezzo più debole.'),
      step('Turn off Krisp and echo cancelling if you do not need them', 'User Settings, Voice & Video. They use the CPU all the time you talk.', 'Spegni Krisp e cancellazione eco se non servono', 'Impostazioni utente, Voce e video. Usano la CPU per tutto il tempo in cui parli.'),
      step('Do not watch streams while you play', 'A video in Discord costs as much as one in the browser.', 'Non guardare stream mentre giochi', 'Un video in Discord costa quanto uno nel browser.'),
      step('Stop it from starting with Windows', 'In System, Startup.', 'Non farlo partire con Windows', 'In Sistema, Avvio.'),
    ],
  },
  {
    id: 'obs', topic: 'gear', minutes: 15, words: 'obs stream streaming record registrare twitch encoder nvenc overload sovraccarico lag dropped frame persi',
    title: ['Stream or record without lag', 'Streammare o registrare senza lag'], gain: ['A smooth stream that costs the game little.', 'Uno stream fluido che al gioco costa poco.'],
    steps: [
      step('Start OBS as administrator', 'Right click, Run as administrator. Windows can then keep some of the graphics card free for it. This alone often fixes it.', 'Avvia OBS come amministratore', 'Tasto destro, Esegui come amministratore. Così Windows può tenergli libera una parte della scheda video. Spesso basta questo.'),
      step('Cap the FPS of the game', 'At 99% load the card has nothing left for OBS. Leave some room.', 'Limita gli FPS del gioco', 'Al 99% la scheda non ha più nulla per OBS. Lascia un po’ di margine.'),
      step('Use the encoder of the card', 'Settings, Output, Encoder: NVENC, AMD HW or QuickSync. Not x264, unless you have a very strong CPU.', 'Usa l’encoder della scheda', 'Impostazioni, Uscita, Codificatore: NVENC, AMD HW o QuickSync. Non x264, a meno di avere una CPU molto potente.'),
      step('Lower the output, not the canvas', 'Settings, Video: 1920×1080 or 1280×720 at 60. Still heavy? 30 FPS.', 'Abbassa l’uscita, non la tela', 'Impostazioni, Video: 1920×1080 o 1280×720 a 60. Ancora pesante? 30 FPS.'),
      step('Lighten the scene', 'Animated overlays are web pages. Make browser sources small and remove what nobody notices.', 'Alleggerisci la scena', 'Gli overlay animati sono pagine web. Tieni piccole le fonti browser e togli quello che nessuno nota.'),
      step('Read the numbers', 'View, Stats. Rendering lag means the card is full. Encoding lag means the encoder is. Dropped frames mean the connection.', 'Leggi i numeri', 'Visualizza, Statistiche. Ritardo di rendering: scheda piena. Ritardo di codifica: encoder pieno. Fotogrammi persi: connessione.'),
    ],
    source: ['OBS Project', 'https://obsproject.com/kb/encoding-performance-troubleshooting'],
  },
]
