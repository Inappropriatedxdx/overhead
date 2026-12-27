import { fix, step, type Lesson } from './write.ts'

export const PARTS: Lesson[] = [
  {
    id: 'bios-update', topic: 'parts', minutes: 20, words: 'bios update aggiornare aggiornamento flash firmware scheda madre mainboard uefi',
    title: ['Update the BIOS safely', 'Aggiornare il BIOS senza rischi'], gain: ['For new CPUs, unstable memory or a security error. If nothing is wrong, there is no need.', 'Per CPU nuove, memoria instabile o un errore di sicurezza. Se va tutto bene non serve.'],
    steps: [
      step('Find the exact model', 'Look for BaseBoard Product and BIOS Version. One wrong letter is another board.', 'Trova il modello esatto', 'Cerca Prodotto scheda di base e Versione BIOS. Una lettera sbagliata è un’altra scheda.', 'msinfo32.exe'),
      step('Download it only from the maker', 'Support page of that model, BIOS section. Skip versions marked Beta. For a laptop or a ready-made PC use the site of its brand.', 'Scaricalo solo dal produttore', 'Pagina di supporto di quel modello, sezione BIOS. Salta le versioni Beta. Per portatili e PC già pronti usa il sito della marca.'),
      step('Have your BitLocker key ready', 'Windows can ask for it afterwards.', 'Tieni pronta la chiave BitLocker', 'Dopo, Windows può chiederla.', 'https://aka.ms/myrecoverykey'),
      step('Photograph your BIOS settings', 'The update deletes them: XMP or EXPO, fans, boot order.', 'Fotografa le impostazioni del BIOS', 'L’aggiornamento le cancella: XMP o EXPO, ventole, ordine di avvio.'),
      step('Put the file on a USB stick', 'Formatted as FAT32. Unpack the ZIP first.', 'Metti il file su una chiavetta', 'Formattata in FAT32. Prima estrai lo ZIP.'),
      step('Start it from inside the BIOS', 'EZ Flash on ASUS, M-Flash on MSI, Q-Flash on Gigabyte, Instant Flash on ASRock.', 'Avvialo da dentro il BIOS', 'EZ Flash su ASUS, M-Flash su MSI, Q-Flash su Gigabyte, Instant Flash su ASRock.'),
      step('Do not touch the power', 'Not even if the screen stays black for some minutes. Then set your options again.', 'Non togliere la corrente', 'Neanche se lo schermo resta nero per qualche minuto. Poi rimetti le tue opzioni.'),
    ],
    help: [fix('The power went out in the middle', 'Many boards can recover with a USB stick and the BIOS Flashback button on the back. The manual shows how.', 'È andata via la corrente a metà', 'Molte schede si recuperano con una chiavetta e il tasto BIOS Flashback sul retro. Il manuale spiega come.')],
  },
  {
    id: 'intel-13-14', topic: 'parts', minutes: 20, words: 'intel 13900k 14900k 13700k 14700k 13600k 14600k 13th 14th raptor lake crash microcode instability instabile out of video memory memoria video esaurita',
    title: ['Intel 13th and 14th gen: stop the crashes', 'Intel 13ª e 14ª gen: fermare i crash'], gain: ['Protects desktop CPUs that can wear out from too much voltage.', 'Protegge le CPU desktop che possono rovinarsi per la tensione troppo alta.'],
    steps: [
      step('See if it is about you', 'Desktop Core i5, i7 or i9 with a number that starts with 13 or 14, above all K models. Laptops are not affected.', 'Guarda se ti riguarda', 'Core i5, i7 o i9 desktop con un numero che inizia per 13 o 14, soprattutto i modelli K. I portatili non sono coinvolti.'),
      step('Know the signs', 'Crashes while a game builds shaders, or “out of video memory” with plenty of it free.', 'Riconosci i segnali', 'Crash mentre un gioco crea gli shader, o “memoria video esaurita” quando ce n’è ancora.'),
      step('Update the BIOS', 'Take a version whose notes mention microcode 0x12F or newer. This comes first, even without crashes.', 'Aggiorna il BIOS', 'Prendi una versione che nelle note cita il microcode 0x12F o successivo. Va fatto per primo, anche senza crash.'),
      step('Choose Intel Default Settings', 'In the BIOS, after the update. Many boards used to run these CPUs above the limits of Intel.', 'Scegli Intel Default Settings', 'Nel BIOS, dopo l’aggiornamento. Molte schede spingevano queste CPU oltre i limiti di Intel.'),
      step('Test it', 'In Lab, Overclock, run the stability test.', 'Provalo', 'In Lab, Overclock, avvia il test di stabilità.'),
    ],
    help: [fix('It still crashes', 'A CPU that is already damaged does not heal. Intel added two years of warranty for these models: ask for a replacement.', 'Crasha ancora', 'Una CPU già rovinata non guarisce. Intel ha aggiunto due anni di garanzia per questi modelli: chiedi la sostituzione.')],
    source: ['Notebookcheck', 'https://www.notebookcheck.net/Intel-has-yet-another-microcode-for-13th-14th-gen-CPU-stability-issues.1013814.0.html'],
  },
  {
    id: 'cooling', topic: 'parts', minutes: 30, words: 'temperature hot heat fan dust polvere caldo calore temperatura ventole raffreddare thermal paste pasta termica throttling rumore surriscalda overheating scotta',
    title: ['Cool down a hot PC', 'Raffreddare un PC caldo'], gain: ['A PC that gets too hot slows itself down to protect itself.', 'Un PC troppo caldo rallenta da solo per proteggersi.'],
    steps: [
      step('Measure first', 'In Lab, Live, after twenty minutes of play. A graphics card above 83 °C has something to gain.', 'Prima misura', 'In Lab, Dal vivo, dopo venti minuti di gioco. Una scheda video sopra gli 83 °C ha margine.'),
      step('Give it air', 'Ten centimetres free behind and above. Not in a closed desk, not on carpet.', 'Dagli aria', 'Dieci centimetri liberi dietro e sopra. Non chiuso in un mobile, non sul tappeto.'),
      step('Remove the dust', 'PC off and unplugged. Hold each fan with a finger and use compressed air on filters, card and cooler.', 'Togli la polvere', 'PC spento e staccato. Tieni ferma ogni ventola con un dito e usa aria compressa su filtri, scheda e dissipatore.'),
      step('Check that all fans turn', 'And that they push in at the front and out at the back.', 'Controlla che girino tutte le ventole', 'E che spingano dentro davanti e fuori dietro.'),
      step('Make them start earlier', 'The BIOS has a fan curve. 60% at 65 °C and 80% at 75 °C is a good start.', 'Falle partire prima', 'Nel BIOS c’è una curva delle ventole. 60% a 65 °C e 80% a 75 °C è un buon inizio.'),
      step('New paste after four or five years', 'Only if the CPU is hot with clean fans. A pea in the middle is enough.', 'Pasta nuova dopo quattro o cinque anni', 'Solo se la CPU è calda a ventole pulite. Basta un pisello al centro.'),
    ],
    help: [fix('Side panel off, and it is much cooler', 'Then the case lacks air. Add one fan at the front before you buy a bigger cooler.', 'Senza pannello laterale è molto più fresco', 'Allora al case manca aria. Aggiungi una ventola davanti prima di comprare un dissipatore più grande.')],
  },
  {
    id: 'quiet-card', topic: 'parts', minutes: 10, words: 'quiet silent rumorosa silenziosa power limit gpu noise rumore undervolt consumo scheda video fan',
    title: ['A quieter card for almost no FPS', 'Scheda più silenziosa quasi senza perdere FPS'], gain: ['The last bit of power brings much heat and few frames.', 'L’ultima parte di potenza porta molto calore e pochi fotogrammi.'],
    steps: [
      step('Note your values', 'In Lab, Live, while you play: temperature, watts and FPS.', 'Segna i tuoi valori', 'In Lab, Dal vivo, mentre giochi: temperatura, watt e FPS.'),
      step('Lower the power limit to 85%', 'In Lab, Overclock, on supported cards. Each try goes back by itself unless you keep it.', 'Porta il limite di potenza all’85%', 'In Lab, Overclock, sulle schede supportate. Ogni prova torna indietro da sola se non la tieni.'),
      step('Play and compare', 'Expect to lose only a few percent, with a clearly cooler card.', 'Gioca e confronta', 'Di solito perdi pochi punti percentuali e la scheda è molto più fresca.'),
      step('Go down to 75% if you like it', 'Stop when you notice the FPS.', 'Scendi al 75% se ti piace', 'Fermati quando noti gli FPS.'),
      step('Cap the FPS too', 'A card that does not draw 400 frames for a menu stays silent.', 'Limita anche gli FPS', 'Una scheda che non disegna 400 fotogrammi per un menu resta silenziosa.'),
    ],
  },
  {
    id: 'ryzen-curve', topic: 'parts', minutes: 40, words: 'ryzen curve optimizer pbo precision boost overdrive undervolt amd cpu 5600x 5800x 7600x 7800x3d',
    title: ['Ryzen: cooler and a little faster', 'Ryzen: più fresco e un po’ più veloce'], gain: ['Less voltage, so the CPU holds its top clock longer. For people who like to tinker.', 'Meno tensione, così la CPU tiene più a lungo la frequenza massima. Per chi ama smanettare.'],
    steps: [
      step('See if you have it', 'Ryzen 5000 desktop or newer. The 5800X3D and some boards do not offer it. AMD does not cover it in the warranty.', 'Guarda se ce l’hai', 'Ryzen 5000 desktop o successivi. Il 5800X3D e alcune schede non lo offrono. AMD non lo copre in garanzia.'),
      step('Measure first', 'Run the benchmark in Lab and note the points.', 'Prima misura', 'Avvia il benchmark in Lab e segna i punti.'),
      step('Open Curve Optimizer', 'In the BIOS: Precision Boost Overdrive, Advanced, Curve Optimizer. Often under Advanced, AMD Overclocking.', 'Apri Curve Optimizer', 'Nel BIOS: Precision Boost Overdrive, Advanced, Curve Optimizer. Spesso sotto Advanced, AMD Overclocking.'),
      step('All cores, Negative, 10', 'Leave everything else on Auto. Save with F10.', 'All cores, Negative, 10', 'Lascia tutto il resto su Auto. Salva con F10.'),
      step('Test for a long time', 'Stability test in Lab, then a few days of normal use. These errors often come while the PC is idle, as a sudden restart.', 'Prova a lungo', 'Test di stabilità in Lab, poi qualche giorno di uso normale. Questi errori arrivano spesso a PC fermo, con un riavvio improvviso.'),
      step('Go to 15, then 20', 'Only after days without trouble. Any restart: go back by 5.', 'Passa a 15, poi 20', 'Solo dopo giorni senza problemi. Se si riavvia, torna indietro di 5.'),
    ],
  },
  {
    id: 'card-seat', topic: 'parts', minutes: 15, words: 'pcie x16 x8 slot power cable cavi alimentazione scheda video gpu lenta slow 12vhpwr adapter adattatore',
    title: ['Is the graphics card connected right?', 'La scheda video è collegata bene?'], gain: ['A wrong slot or cable can cost you more than any setting gives.', 'Uno slot o un cavo sbagliato può costarti più di quanto dia ogni impostazione.'],
    steps: [
      step('Look at where the monitor is plugged in', 'It must be the card, low on the back of the PC, and not the plugs near the USB ports.', 'Guarda dov’è attaccato il monitor', 'Deve essere la scheda, in basso sul retro del PC, e non le prese vicino alle USB.'),
      step('Read the slot speed', 'The free tool GPU-Z shows Bus Interface. With a game running it should say x16, or x8 on cards made for x8.', 'Leggi la velocità dello slot', 'Il programma gratuito GPU-Z mostra Bus Interface. Con un gioco aperto deve dire x16, o x8 sulle schede fatte per x8.', 'https://www.techpowerup.com/gpuz/'),
      step('Use the top slot', 'PC off and unplugged. The long slot closest to the CPU is the fast one. Push until it clicks.', 'Usa lo slot in alto', 'PC spento e staccato. Lo slot lungo più vicino alla CPU è quello veloce. Spingi fino al clic.'),
      step('One power cable for each plug', 'With two or three plugs on the card, use separate cables from the power supply, not one cable with two ends.', 'Un cavo per ogni connettore', 'Se la scheda ha due o tre connettori, usa cavi separati dall’alimentatore, non uno solo con due spine.'),
      step('Push the small 16-pin plug all the way in', 'No gap may be visible, and no sharp bend right behind it. A loose one can melt.', 'Spingi a fondo il connettore a 16 pin', 'Non si deve vedere nessuno spazio, e niente pieghe strette subito dietro. Se è lento può fondere.'),
    ],
  },
]
