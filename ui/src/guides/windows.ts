import { fix, step, type Lesson } from './write.ts'

export const WINDOWS: Lesson[] = [
  {
    id: 'new-pc', topic: 'windows', minutes: 60, words: 'new pc nuovo setup format formattato formattare reinstall reinstallato windows inizio start configurare ordine',
    title: ['A new or freshly installed PC, in order', 'PC nuovo o appena formattato, in ordine'], gain: ['An hour now saves you days of searching later.', 'Un’ora adesso ti evita giorni di ricerche dopo.'],
    steps: [
      step('Windows Update until nothing is left', 'Restart and check again, two or three times.', 'Windows Update finché non resta niente', 'Riavvia e controlla di nuovo, due o tre volte.', 'ms-settings:windowsupdate'),
      step('Chipset, network and audio drivers', 'From the support page of your mainboard or laptop.', 'Driver di chipset, rete e audio', 'Dalla pagina di supporto della scheda madre o del portatile.'),
      step('Graphics driver', 'From nvidia.com, amd.com or intel.com.', 'Driver della scheda video', 'Da nvidia.com, amd.com o intel.com.'),
      step('Run the check here', 'System, Check. Memory speed and monitor rate are wrong on many new PCs.', 'Fai il controllo qui', 'Sistema, Controllo. Su molti PC nuovi velocità della RAM e frequenza del monitor sono sbagliate.'),
      step('Remove what came with it', 'Trial antivirus and tools of the maker you do not use. Windows has its own antivirus.', 'Togli quello che c’era già', 'Antivirus in prova e programmi del produttore che non usi. Windows ha già il suo antivirus.', 'ms-settings:appsfeatures'),
      step('Clean the startup list', 'System, Startup, after you have installed your apps.', 'Pulisci l’avvio', 'Sistema, Avvio, dopo aver installato le tue app.'),
      step('Prepare the PC and measure', 'Press the button on Home, then run the benchmark in Lab. Keep the result: one day you will want to compare.', 'Prepara il PC e misura', 'Premi il tasto nella Home, poi avvia il benchmark in Lab. Tieni il risultato: un giorno vorrai confrontarlo.'),
    ],
  },
  {
    id: 'crash-cause', topic: 'windows', minutes: 15, words: 'crash blue screen bsod schermata blu restart riavvia spegne chiude errore error codice minidump',
    title: ['Find out why the PC crashes', 'Capire perché il PC crasha'], gain: ['Windows writes it down. You only need to know where.', 'Windows lo scrive. Basta sapere dove.'],
    steps: [
      step('Open the reliability history', 'Press Start, type reliability and open View reliability history.', 'Apri la cronologia affidabilità', 'Premi Start, scrivi affidabilità e apri Visualizza cronologia affidabilità.'),
      step('Click the day with the red cross', 'Is it always the same program? Then repair or reinstall that one.', 'Clicca il giorno con la croce rossa', 'È sempre lo stesso programma? Allora ripara o reinstalla quello.'),
      step('Blue screen? Write down the code', 'For example MEMORY_MANAGEMENT or WHEA_UNCORRECTABLE_ERROR. The first points to memory, the second to CPU or voltage.', 'Schermata blu? Segna il codice', 'Per esempio MEMORY_MANAGEMENT o WHEA_UNCORRECTABLE_ERROR. Il primo fa pensare alla memoria, il secondo a CPU o tensione.'),
      step('Go back to normal speeds', 'Reset the overclock in Lab and turn off XMP or EXPO for a day. If the crashes stop, that was it.', 'Torna alle velocità normali', 'Azzera l’overclock in Lab e spegni XMP o EXPO per un giorno. Se i crash finiscono, era quello.'),
      step('Test the memory', 'Windows restarts and checks it. Any error at all means a bad stick or settings that are too fast.', 'Prova la memoria', 'Windows riavvia e la controlla. Anche un solo errore vuol dire banco guasto o impostazioni troppo spinte.', 'mdsched.exe'),
      step('Think about the power supply', 'A PC that turns off at once under load, with no blue screen, often has a weak or old one.', 'Pensa all’alimentatore', 'Un PC che si spegne di colpo sotto sforzo, senza schermata blu, spesso ne ha uno debole o vecchio.'),
    ],
  },
  {
    id: 'repair-windows', topic: 'windows', minutes: 20, words: 'sfc scannow dism repair windows riparare file di sistema corrupted corrotti strano',
    title: ['Repair Windows without reinstalling', 'Riparare Windows senza formattare'], gain: ['For odd errors and Windows parts that stopped working. It does not add FPS.', 'Per errori strani e parti di Windows che non vanno più. Non aggiunge FPS.'],
    steps: [
      step('Open Terminal as administrator', 'Right click on Start, Terminal (Admin).', 'Apri il Terminale come amministratore', 'Tasto destro su Start, Terminale (Admin).'),
      step('First command', 'Type DISM.exe /Online /Cleanup-image /Restorehealth and press Enter. It downloads healthy files. It can seem stuck at 62%: wait.', 'Primo comando', 'Scrivi DISM.exe /Online /Cleanup-image /Restorehealth e premi Invio. Scarica file sani. Può sembrare fermo al 62%: aspetta.'),
      step('Second command', 'Type sfc /scannow and press Enter. Do not close the window before 100%.', 'Secondo comando', 'Scrivi sfc /scannow e premi Invio. Non chiudere la finestra prima del 100%.'),
      step('Read the result', 'No integrity violations: Windows was fine. Repaired: restart. Could not fix some: run both once more.', 'Leggi il risultato', 'Nessuna violazione di integrità: Windows era a posto. Riparati: riavvia. Impossibile correggerne alcuni: ripeti entrambi una volta.'),
      step('Still broken? Reinstall and keep everything', 'Settings, System, Recovery, Fix problems using Windows Update. Files and programs stay.', 'Ancora rotto? Reinstalla tenendo tutto', 'Impostazioni, Sistema, Ripristino, Risolvi i problemi con Windows Update. File e programmi restano.', 'ms-settings:recovery'),
    ],
    source: ['Microsoft', 'https://support.microsoft.com/article/79aa86cb-ca52-166a-92a3-966e85d4094e'],
  },
  {
    id: 'update-slow', topic: 'windows', minutes: 15, words: 'windows update slower fps dropped aggiornamento peggio lento disinstallare uninstall kb dopo',
    title: ['Games got slower after an update', 'Giochi più lenti dopo un aggiornamento'], gain: ['Goes back one step at a time, so you know what it was.', 'Torna indietro un passo alla volta, così sai cos’era.'],
    steps: [
      step('Wait a day', 'After a big update Windows indexes files and games build shaders again. Often it passes.', 'Aspetta un giorno', 'Dopo un grosso aggiornamento Windows indicizza i file e i giochi ricreano gli shader. Spesso passa.'),
      step('Run the check', 'Updates can put the monitor back to 60 Hz. System, Check shows it.', 'Fai il controllo', 'Gli aggiornamenti possono riportare il monitor a 60 Hz. Lo mostra Sistema, Controllo.'),
      step('Look at what was installed', 'Windows itself, or a graphics driver? Compare the dates.', 'Guarda cosa è stato installato', 'Windows o un driver video? Confronta le date.', 'ms-settings:windowsupdate-history'),
      step('Go back with the driver first', 'Install the version from before. It is the more common cause.', 'Prima torna indietro col driver', 'Installa la versione di prima. È la causa più comune.'),
      step('Then remove the Windows update', 'On the same page, Uninstall updates, the newest KB. Then pause updates for one week, not longer: they close security holes.', 'Poi togli l’aggiornamento di Windows', 'Nella stessa pagina, Disinstalla aggiornamenti, il KB più recente. Poi sospendi gli aggiornamenti per una settimana, non di più: chiudono falle di sicurezza.'),
    ],
  },
  {
    id: 'clean-boot', topic: 'windows', minutes: 20, words: 'clean boot avvio pulito msconfig services servizi conflict conflitto programma colpevole background',
    title: ['Find the program that causes trouble', 'Trovare il programma che dà problemi'], gain: ['Starts Windows with only its own parts, then adds yours back.', 'Avvia Windows solo con le sue parti, poi rimetti le tue.'],
    steps: [
      step('Open System Configuration', 'Services tab, tick Hide all Microsoft services. This tick matters.', 'Apri Configurazione di sistema', 'Scheda Servizi, spunta Nascondi tutti i servizi Microsoft. Questa spunta è importante.', 'msconfig.exe'),
      step('Turn off the rest', 'Press Disable all. Then tick vgc again, or VALORANT will not start.', 'Disattiva il resto', 'Premi Disabilita tutto. Poi rispunta vgc, altrimenti VALORANT non parte.'),
      step('Turn off the startup apps', 'In System, Startup. Note which ones were on.', 'Disattiva le app all’avvio', 'In Sistema, Avvio. Segna quali erano attive.'),
      step('Restart and play', 'Problem gone? One of them was the cause. Still there? It is a driver, Windows or a part.', 'Riavvia e gioca', 'Il problema è sparito? Era uno di quelli. C’è ancora? È un driver, Windows o un componente.'),
      step('Turn half of them on again', 'Restart and test. Keep halving the group with the problem until one is left.', 'Riattivane metà', 'Riavvia e prova. Continua a dividere il gruppo con il problema finché ne resta uno.'),
      step('Put everything back', 'In System Configuration, General, Normal startup.', 'Rimetti tutto a posto', 'In Configurazione di sistema, Generale, Avvio normale.', 'msconfig.exe'),
    ],
  },
  {
    id: 'page-file', topic: 'windows', minutes: 5, words: 'page file paging memoria virtuale virtual memory out of memory esaurita crash ram insufficiente',
    title: ['“Out of memory” with memory left', '“Memoria esaurita” ma ce n’è ancora'], gain: ['Games crash when someone turned off the page file to be faster.', 'I giochi crashano se qualcuno ha spento il file di paging per andare più veloce.'],
    steps: [
      step('Open Performance Options', 'Advanced tab, Virtual memory, Change.', 'Apri Opzioni prestazioni', 'Scheda Avanzate, Memoria virtuale, Cambia.', 'SystemPropertiesPerformance.exe'),
      step('Tick Automatically manage', 'It is the first line. Windows then makes it as large as needed.', 'Spunta Gestisci automaticamente', 'È la prima riga. Windows lo fa grande quanto serve.'),
      step('Leave 20 GB free on that disk', 'The file needs room to grow.', 'Lascia 20 GB liberi su quel disco', 'Il file ha bisogno di spazio per crescere.'),
      step('Restart', 'Then try the game that crashed.', 'Riavvia', 'Poi prova il gioco che crashava.'),
    ],
    help: [fix('It stays on “out of video memory”', 'That is the memory of the graphics card: lower the textures. With an Intel 13th or 14th gen CPU read that guide.', 'Resta “memoria video esaurita”', 'Quella è la memoria della scheda video: abbassa le texture. Con una CPU Intel di 13ª o 14ª generazione leggi la guida apposta.')],
  },
  {
    id: 'quiet-windows', topic: 'windows', minutes: 5, words: 'notifications notifiche focus non disturbare popup alt tab desktop minimize esce dal gioco widget',
    title: ['Nothing pops up while you play', 'Niente che spunta mentre giochi'], gain: ['No more banners over the match, no more jumps to the desktop.', 'Basta avvisi sopra la partita e salti sul desktop.'],
    steps: [
      step('Turn on Do not disturb for games', 'Under Turn on automatically, tick When playing a game.', 'Attiva Non disturbare per i giochi', 'In Attiva automaticamente, spunta Durante un gioco.', 'ms-settings:notifications'),
      step('Turn off Sticky Keys', 'In System, Windows. Pressing Shift five times then does nothing.', 'Disattiva i tasti permanenti', 'In Sistema, Windows. Così premere Maiusc cinque volte non fa nulla.'),
      step('Set your playing hours', 'Windows Update, Advanced options, Active hours. It does not restart in that time.', 'Imposta le ore in cui giochi', 'Windows Update, Opzioni avanzate, Orario di attività. In quel periodo non si riavvia.', 'ms-settings:windowsupdate'),
      step('Catch the one that steals the focus', 'If the game drops to the desktop on its own, look at which app has just changed in the taskbar. Updaters are the usual ones.', 'Scopri chi ruba lo schermo', 'Se il gioco torna al desktop da solo, guarda quale app è cambiata nella barra. Di solito sono i programmi che si aggiornano.'),
    ],
  },
]
