import type { Board, Finding, Net } from './api.ts'

export type Step = { do: string; how: string; with?: (string | number)[]; open?: string }
export type Guide = { id: string; title: string; minutes: number; gain: string; steps: Step[]; help?: [string, string][]; source?: readonly [name: string, link: string] }

type Bios = { key: string; memory: string; bar: string }
const BIOS: [RegExp, Bios][] = [
  [/asus/i, { key: 'Del / F2',
    memory: 'On the first page find XMP, EXPO or D.O.C.P. and choose Profile 1. Not there? Press F7, open Ai Tweaker (Extreme Tweaker on ROG boards) and set Ai Overclock Tuner to XMP, EXPO or D.O.C.P.',
    bar: 'Press ReSize BAR at the top of the screen and turn it on. Not there? Press F7, open Advanced, PCI Subsystem Settings, set Above 4G Decoding to Enabled and Re-Size BAR Support to Auto.' }],
  [/micro-star|msi/i, { key: 'Del',
    memory: 'Press the XMP, A-XMP or EXPO button at the top of the screen, so profile 1 lights up.',
    bar: 'Press F7, open Settings, Advanced, PCIe Sub-system Settings. Set Above 4G to Enabled and Re-Size BAR Support to Enabled or Auto.' }],
  [/gigabyte/i, { key: 'Del',
    memory: 'Press F2 for Advanced Mode, open Tweaker (M.I.T. on older boards) and set XMP / EXPO Profile to Profile 1.',
    bar: 'Press F2 for Advanced Mode and open Settings, IO Ports. Set Above 4G Decoding to Enabled and Re-Size BAR Support to Auto.' }],
  [/asrock/i, { key: 'F2 / Del',
    memory: 'Press F6 for Advanced Mode, open OC Tweaker, then DRAM Profile. Choose XMP or EXPO Profile 1.',
    bar: 'Press F6 for Advanced Mode, open Advanced, then Chipset or PCI Configuration. Set Above 4G Decoding to Enabled and Re-Size BAR Support to Auto.' }],
]
const OTHER: Bios = { key: 'Del / F2',
  memory: 'Look for the words XMP, EXPO or DOCP, often under Overclocking, Tweaker or Memory. Choose Profile 1. Many laptops and office PCs do not have it.',
  bar: 'Look for Above 4G Decoding and Re-Size BAR Support, often under Advanced or PCI. Turn on both.' }
export const biosOf = (maker: string) => BIOS.find(([r]) => r.test(maker))?.[1] ?? OTHER

const enter = (bios: Bios): Step[] => [
  { do: 'Take a photo of these steps', how: 'The PC restarts, so this page closes.' },
  { do: 'Have your BitLocker key ready', how: 'If Windows encrypts your disk, it can ask for this key after a change in the BIOS. You find it in your Microsoft account.', open: 'https://aka.ms/myrecoverykey' },
  { do: 'Restart and enter the BIOS', how: 'As soon as the screen goes black, press {0} again and again. If Windows starts, restart and try again.', with: [bios.key] },
]
const NO_START: [string, string] = ['The PC does not start', 'Wait five minutes. Then turn it off, unplug it for ten seconds and start it. After a few failed starts most boards go back to safe values by themselves. If not, the manual shows how to clear the CMOS.']

export function guideFor(f: Pick<Finding, 'id' | 'note' | 'display'>, board: Board | null): Guide | null {
  const bios = biosOf(board?.maker ?? '')
  const rated = /rated for (\d+)/.exec(f.note)?.[1]
  if (f.id.startsWith('display')) return {
    id: 'display', title: 'Give the monitor its full speed', minutes: 2, gain: 'You see more of the frames your PC already makes.',
    steps: [
      { do: 'Press the button with the higher number', how: 'Overhead tries it for 15 seconds. If you see the picture, press Keep. If the screen stays black, wait: it goes back by itself.' },
      { do: 'Or do it in Windows', how: 'Settings, System, Display, Advanced display. Choose the highest refresh rate.', open: 'ms-settings:display-advanced' },
      { do: 'Check the cable', how: 'Is the rate missing from the list? Use a DisplayPort cable and plug it into the graphics card, not into the mainboard.' },
      { do: 'Set the same number in each game', how: 'Look in the video settings of the game, in fullscreen mode. Some games keep the old rate.' },
    ],
  }
  if (f.id === 'ram_speed') return {
    id: 'ram_speed', title: 'Bring the memory to full speed', minutes: 10, gain: 'Often the biggest free gain in games held back by the CPU, such as VALORANT.',
    steps: [
      ...enter(bios),
      { do: 'Turn on the memory profile', how: bios.memory },
      { do: 'Save with F10', how: 'Confirm with Yes. The PC can turn off and on a few times, and the first start can take several minutes. Do not unplug it.' },
      { do: 'Check that it worked', how: rated ? 'Open this check again: the memory should run at about {0}.' : 'Open this check again: the memory should run faster than before.', with: rated ? [rated] : [] },
      { do: 'Test it for 10 minutes', how: 'In Lab, Overclock, start the stability test. No wrong results means you are done.' },
    ],
    help: [
      NO_START,
      ['Crashes or wrong results', 'Go back to the same menu and lower the memory speed by one step, or turn the profile off. Not every CPU holds the fastest memory.'],
      ['I cannot find the menu', 'Names change from model to model. Search the web for the name of your mainboard and the word XMP.'],
    ],
  }
  if (f.id === 'rebar') return board && !board.uefi ? {
    id: 'rebar', title: 'Leave Resizable BAR off', minutes: 1, gain: 'On this PC the change would stop Windows from starting.',
    steps: [{ do: 'Do not change it', how: 'Windows was installed here in the old BIOS mode. Resizable BAR needs UEFI mode. If you ever install Windows again, choose UEFI and come back.' }],
  } : {
    id: 'rebar', title: 'Turn on Resizable BAR', minutes: 10, gain: 'A few percent in many newer games, nothing in some older ones.',
    steps: [
      ...enter(bios),
      { do: 'Turn on two settings', how: bios.bar },
      { do: 'Turn CSM off, if you see it', how: 'It is usually under Boot. Your Windows is already in UEFI mode, so it starts without it.' },
      { do: 'Save with F10', how: 'Confirm with Yes and let Windows start.' },
      { do: 'Check that it worked', how: 'Open this check again. If it is still off, update the BIOS and the graphics driver from the makers’ sites.' },
    ],
    help: [NO_START],
  }
  if (f.id === 'ram_channels') return {
    id: 'ram_channels', title: 'Add the second memory stick', minutes: 15, gain: 'Two sticks are read together. The slowest frames gain the most.',
    steps: [
      { do: 'Read what you have', how: 'In Lab, Live, look at the memory card: size, type and speed.' },
      { do: 'Buy the same stick, or a kit of two', how: 'Same type, size and speed. A kit of two made together gives the least trouble.' },
      { do: 'Turn off and unplug the PC', how: 'Hold the power button for ten seconds, then touch the metal of the case.' },
      { do: 'Use the right slots', how: 'With four slots use the second and the fourth, counting from the CPU. Push until both ends click.' },
      { do: 'Check that it worked', how: 'Start the PC and open this check again. Then turn on XMP or EXPO, if it is off.' },
    ],
    help: [NO_START],
  }
  if (f.id === 'ram_size') return {
    id: 'ram_size', title: 'Make the memory last', minutes: 5, gain: 'Fewer stutters when a game needs more memory.',
    steps: [
      { do: 'Close the browser before you play', how: 'It is usually the app that takes the most. In Games you can have it closed by itself.' },
      { do: 'Stop apps that start with Windows', how: 'In System, Startup, turn off what you do not use every day.' },
      { do: 'Lower the texture quality in the game', how: 'It is the setting that uses the most memory.' },
      { do: 'Think about 16 GB', how: 'Many newer games ask for it. Two equal sticks are better than one large one.' },
    ],
  }
  if (f.id === 'disk') return {
    id: 'disk', title: 'Make room on the disk', minutes: 10, gain: 'Shaders and updates need free space. An almost full SSD slows down.',
    steps: [
      { do: 'Clean here first', how: 'In System, Clean, remove temporary files and old logs.' },
      { do: 'See what takes the space', how: 'Settings, System, Storage shows it by type.', open: 'ms-settings:storagesense' },
      { do: 'Remove games you do not play', how: 'Use the game’s launcher, so nothing is left behind.' },
      { do: 'Move big games to another disk', how: 'Steam, Epic Games and Battle.net can do it from the settings of each game.' },
    ],
  }
  return null
}

export function netGuide(net: Net): Guide | null {
  if (net.good) return null
  const home = !!net.router && (net.router.lost > 0 || net.router.jitter > 5)
  return home ? {
    id: 'net-home', title: 'Fix the connection at home', minutes: 10, gain: 'The problem is between your PC and the router, so you can fix it.',
    steps: [
      { do: 'Use a cable', how: 'Even a long, cheap one is steadier than Wi-Fi.' },
      { do: 'No cable? Use 5 GHz Wi-Fi', how: 'Choose the network that ends in 5G, or split the two names in the router. Stay in the same room if you can.', open: 'ms-settings:network-status' },
      { do: 'Stop downloads', how: 'Look at Steam, Windows Update, phones and TVs in the house.' },
      { do: 'Restart the router', how: 'Unplug it for thirty seconds and wait two minutes.' },
      { do: 'Test again', how: 'The router line should show no losses.' },
    ],
  } : {
    id: 'net-out', title: 'Fix the line outside', minutes: 15, gain: 'Your home network is fine. This is about the line of your provider.',
    steps: [
      { do: 'Stop downloads and streams', how: 'Test again. If it is good now, that was it: pause them while you play.' },
      { do: 'Restart the router', how: 'Unplug it for thirty seconds and wait two minutes.' },
      { do: 'Test at another hour', how: 'Bad only in the evening means the line of your area is full.' },
      { do: 'Choose the closest server in the game', how: 'Distance adds delay that no setting can remove.' },
      { do: 'Call your provider', how: 'Tell them how many packets are lost to 1.1.1.1 and at what hour. It helps them more than “the internet is slow”.' },
    ],
  }
}
