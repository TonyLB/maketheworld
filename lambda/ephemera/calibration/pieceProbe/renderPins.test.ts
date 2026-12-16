//
// Every registered piece's render pinned, cell by cell, under its default options and each arm it takes (calibration AGENT.md,
// "Piece views"): the hashes were read from the code on 2026-11-22, before the scene side joined the views, not from batch reports. A refactor that
// keeps these green keeps every prompt byte for byte. The trial's batch-reported pins (`oraclePieces/trial/renderPins.test.ts`) and
// `playByPlay`'s and `consequences`' stay where they are. The verdict has no golden rebuttals, so it is pinned on the lifted pairs only.
//
import { g60Upstream } from '../oraclePieces/triage/groundingOnParseFixture'
import { gs3bSuitabilityOptions } from '../oraclePieces/triage/suitabilityFixture'
import { textHash } from '../textHash'
import { cellRenders } from './fannedPiece'
import type { RegisteredPiece } from './oraclePiece'
import { pieces } from './pieces'
import { unregisteredTriagePieces } from '../oraclePieces/triage/unregisteredPieces'

/** A pin: the options it renders under, a label for them where their JSON is too long to name a test by, and each cell's hash. */
type Pin = { options: unknown; label?: string; hashes: Record<string, string> }

// Not from 2026-11-22: pinned when triage's cells became its corpus, 2026-11-25. Nine rows are commands of its expansion probe's, whose pins
// they keep. Its branch-only arm renders the same inputs on its default wording, so it keeps the same pins.
// triageGrounding's own view, from 2026-11-27: the scene without its securing, in the explicit render. The cells with no securing kept triage's pins until the re-pin below.
// T-36 to T-40 (the ambiguous references, 2026-12-01) pinned as added, in every triage table: new cells, every earlier pin unchanged.
// T-41 and T-42 (the mallet twins of T-22 and T-27, 2026-12-02) pinned as added, in every triage table: new cells, every earlier pin unchanged.
// Re-pinned 2026-12-03, every cell: the grounding render leaves out the intent's line, which repeated the step word for word (`restatedIntents`).
const TRIAGE_GROUNDING_PINS: Record<string, string> = {
    'T-1': '6fa3b216', 'T-2': 'c6ca46dd', 'T-3': 'a2530c87', 'T-4': '0c1ab95f', 'T-5': '2ebd48c6', 'T-6': '707d6e0b',
    'T-7': '04d4f04a', 'T-8': '762d1f46', 'T-9': '4cda6dd4', 'T-10': '779b9c06', 'T-11': 'd0db60da', 'T-12': 'a36ba059',
    'T-13': '1e4512b1', 'T-14': 'fdec229c', 'T-15': '70f53748', 'T-16': 'f489b105', 'T-17': '111c245a', 'T-18': '1716ca91',
    'T-19': 'a2a85b51', 'T-20': 'dfbd002a', 'T-21': '4b8ac018', 'T-22': '10dd58aa', 'T-23': '312d1105', 'T-24': '2d58f5e3',
    'T-25': '7e7cb6d4', 'T-26': '2383f5a7', 'T-27': '69d09297', 'T-28': '72650254', 'T-29': '13ebb487', 'T-30': '01b9ebdf',
    'T-31': '827aecbf', 'T-32': '090189e9', 'T-33': 'a15dd398', 'T-34': '84ffe6d2', 'T-35': '1b996372', 'T-36': '1c21565e',
    'T-37': 'be770db7', 'T-38': '0a0d6ffd', 'T-39': 'af8baa4d', 'T-40': 'd3d9902c', 'T-41': 'c761d206', 'T-42': '94c90a45',
}

// triageSuitability (AGENT.focusedGrounding.planning.md, Slice 2), pinned as added 2026-12-09: each call under its row and key, on Gs3B's match
// replies (and Pa7's parse replies they were planned from) in the keyed form, with placeholder part texts. The default (the phrase shown,
// the matched things' sub-scene in the things-alone wording), and the acts with unique matches filled in.
const TRIAGE_SUITABILITY_PINS: Record<string, string> = {
    'T-1#1': '0187251a', 'T-2#1': 'c775536f', 'T-3#1': '3b8f4914', 'T-3#2': 'f4ae8504', 'T-4#1': 'b925d247', 'T-4#2': 'c896fbbd',
    'T-5#1': '3e4e7832', 'T-5#2': '69e646fc', 'T-6#1': 'a56c2fab', 'T-6#2': 'cfd7399e', 'T-7#1': 'd50d2f03', 'T-7#2': 'b781b410',
    'T-8#1': '06bc738c', 'T-8#2': 'cef7b9a5', 'T-9#1': '122888a6', 'T-10#1': 'cc3c1f09', 'T-10#2': '34d613a5', 'T-10#3': '6ecbbe9f',
    'T-11#1': 'b27e3d5f', 'T-11#2': 'c7e5a77a', 'T-11#3': '1486d19d', 'T-12#1': 'c775536f', 'T-13#1': '5c02c914', 'T-13#2': '813f35aa',
    'T-14#1': 'd223ccac', 'T-15#1': '32044b8b', 'T-16#1': '0b4eabe5', 'T-17#1': 'de5bfd92', 'T-18#1': '237ed627', 'T-19#1': '92c6e9da',
    'T-19#2': '2a457e8d', 'T-20#1': '3cf7946c', 'T-21#1': '02213263', 'T-22#1': '69108417', 'T-22#2': '8d0ac4f6', 'T-23#1': '415b558c',
    'T-24#1': '3b3071c4', 'T-25#1': '10d1432a', 'T-25#2': '907c578a', 'T-25#3': '046f704e', 'T-26#1': '663934d0', 'T-26#2': 'bd21df5b',
    'T-27#1': 'a1619a07', 'T-28#1': '50acccce', 'T-28#2': '78a80695', 'T-29#1': '39055efc', 'T-29#2': '3567da1d', 'T-30#1': '9c0819fb',
    'T-30#2': '1091f9db', 'T-31#1': '50650638', 'T-31#2': '0d61fb4c', 'T-31#3': '0e65b515', 'T-32#1': '92f7ba3f', 'T-32#2': '874ec7fc',
    'T-33#1': '78020076', 'T-33#2': '1aa974c9', 'T-33#3': 'c2b7e42d', 'T-34#1': 'ca3a5078', 'T-34#2': '965c7c3c', 'T-35#1': 'c6a1fa9a',
    'T-35#2': 'b45a5c65', 'T-35#3': 'e7cb5162', 'T-36#1': 'c5750b29', 'T-37#1': '19366e96', 'T-38#1': '8c6b0d65', 'T-39#1': '2176a52d',
    'T-39#2': '8a6e3951', 'T-39#3': 'ee37ecca', 'T-40#1': '8b5e0daa', 'T-40#2': 'b3fab414', 'T-41#1': 'f4143f95', 'T-41#2': '50eb035e',
    'T-41#3': '4028d683', 'T-42#1': 'a1619a07', 'T-42#2': 'f9c4511f',
}

const TRIAGE_SUITABILITY_ACTS_FILLED_PINS: Record<string, string> = {
    'T-1#1': 'e4b79394', 'T-2#1': '4c357ff7', 'T-3#1': '60b541fc', 'T-3#2': '989e339b', 'T-4#1': 'b356672d', 'T-4#2': '53f3a2ff',
    'T-5#1': 'bd5df56e', 'T-5#2': 'cb3599d5', 'T-6#1': 'ccc671aa', 'T-6#2': 'ac1acb7b', 'T-7#1': '5d9d0464', 'T-7#2': 'bae715b6',
    'T-8#1': '79ef4c2e', 'T-8#2': '58752db1', 'T-9#1': '10aae61d', 'T-10#1': '144d1fdf', 'T-10#2': '02a17eac', 'T-10#3': '12466f42',
    'T-11#1': '8d0acfdf', 'T-11#2': '006e811d', 'T-11#3': 'f66e35fb', 'T-12#1': '4c357ff7', 'T-13#1': '2d5b1b2d', 'T-13#2': '33d43a2f',
    'T-14#1': '64df8892', 'T-15#1': '0d3ae6f1', 'T-16#1': '12d7084d', 'T-17#1': '492658c2', 'T-18#1': '995da8db', 'T-19#1': '10cd6541',
    'T-19#2': '1ce3aeac', 'T-20#1': '33a134ae', 'T-21#1': 'd178602e', 'T-22#1': '95cf50f1', 'T-22#2': 'b4a1af34', 'T-23#1': '48b98dff',
    'T-24#1': '2eed4090', 'T-25#1': '8d0acfdf', 'T-25#2': '006e811d', 'T-25#3': 'f66e35fb', 'T-26#1': '0fce50bc', 'T-26#2': '89d8b424',
    'T-27#1': '7802cf49', 'T-28#1': '02d24b49', 'T-28#2': '3f4d2c55', 'T-29#1': '28d88d45', 'T-29#2': '6e79e3a8', 'T-30#1': '0fce50bc',
    'T-30#2': '89d8b424', 'T-31#1': '8d0acfdf', 'T-31#2': '006e811d', 'T-31#3': 'f66e35fb', 'T-32#1': 'ab877a74', 'T-32#2': '3f23bc67',
    'T-33#1': '57c8cc0e', 'T-33#2': '8e2d86fe', 'T-33#3': 'bc3ed236', 'T-34#1': 'f21ff80a', 'T-34#2': 'eca700e4', 'T-35#1': '8ba576d1',
    'T-35#2': '0eedfcc1', 'T-35#3': '543fd308', 'T-36#1': '75138ce0', 'T-37#1': '6c8f3319', 'T-38#1': 'e5a9044e', 'T-39#1': '6ad3f481',
    'T-39#2': '747e9bda', 'T-39#3': 'f8e4b887', 'T-40#1': '0875c0fd', 'T-40#2': '75008107', 'T-41#1': 'f00fcfb1', 'T-41#2': '1506a4e5',
    'T-41#3': '1a7981a1', 'T-42#1': '4d223db6', 'T-42#2': 'd13e1cda',
}

const TRIAGE_GROUNDING_ON_PARSE_THINGS_PINS: Record<string, string> = {
    'T-1#1': 'b80f2621', 'T-10#1': 'ed0d5e1b', 'T-10#2': 'a81fe791', 'T-10#3': '194e1047', 'T-11#1': '516b8670', 'T-11#2': '992560ea',
    'T-11#3': 'ad93d875', 'T-12#1': 'eac4acc3', 'T-13#1': '18cdfc65', 'T-13#2': '9e0e4f79', 'T-13#3': 'ddd31737', 'T-14#1': 'e00f60a6',
    'T-14#2': 'd6703380', 'T-15#1': '9d88f26a', 'T-15#2': '7625afd7', 'T-16#1': '12a1724b', 'T-17#1': '52632039', 'T-17#2': '12808c25',
    'T-18#1': 'c2c41b5a', 'T-18#2': 'd04cd71a', 'T-19#1': 'a2f9aa27', 'T-19#2': '622e7146', 'T-2#1': '03cc9bf7', 'T-20#1': 'fae33b53',
    'T-21#1': 'd2697752', 'T-21#2': 'f6cd59e1', 'T-22#1': 'dd8064dc', 'T-22#2': '9e2796e0', 'T-23#1': 'dfac36a9', 'T-24#1': '45c3a2b2',
    'T-25#1': 'bb6a1493', 'T-25#2': '29d9c8b8', 'T-25#3': '8427382f', 'T-26#1': '65abb222', 'T-26#2': 'ccee6f7f', 'T-27#1': '2643bb11',
    'T-27#2': '77a2f5bd', 'T-28#1': '9efc7960', 'T-28#2': 'a2ce6919', 'T-29#1': '2547fc24', 'T-29#2': 'c5a14d04', 'T-29#3': '1301792c',
    'T-3#1': '036a66f5', 'T-3#2': '9f6be2d7', 'T-30#1': 'c283b171', 'T-30#2': '61061755', 'T-31#1': 'c6c26e97', 'T-31#2': '890cd32d',
    'T-31#3': '64d97bd1', 'T-32#1': '5e330e2a', 'T-32#2': '0ded4367', 'T-33#1': 'a681d5c0', 'T-33#2': '2bbc9f1c', 'T-33#3': '8adf7469',
    'T-34#1': '8108157b', 'T-34#2': '772a6a66', 'T-35#1': '7fb0a80d', 'T-35#2': 'a25a14be', 'T-35#3': '591dc704', 'T-36#1': '688ef122',
    'T-36#2': '3389df32', 'T-37#1': '568534e6', 'T-37#2': 'daa9fa5e', 'T-38#1': 'd3f516d0', 'T-38#2': '5b58572a', 'T-39#1': 'b3b9f30c',
    'T-39#2': '12e154f3', 'T-4#1': 'f5a47a67', 'T-4#2': 'a43e4c94', 'T-40#1': '023e348e', 'T-40#2': '987aed8e', 'T-41#1': '8c154314',
    'T-41#2': '75cec007', 'T-41#3': '364b8c87', 'T-42#1': '65f7b71a', 'T-42#2': 'f42501a2', 'T-5#1': '6bb25311', 'T-5#2': '21df9af7',
    'T-6#1': '0a84e5f6', 'T-6#2': 'd9a8b7a9', 'T-7#1': '3e0292e2', 'T-7#2': '032f12eb', 'T-8#1': '914366e4', 'T-8#2': 'cf9dae3b',
    'T-9#1': '8cfc2d33',
}

const TRIAGE_GROUNDING_ON_PARSE_PINS: Record<string, string> = {
    'T-1#1': '9ac18fa2', 'T-2#1': 'ec34ed82', 'T-3#1': 'ee4e78b8', 'T-3#2': 'cfe6392a', 'T-4#1': '8bedcbef', 'T-4#2': '9556974a',
    'T-5#1': '3756a293', 'T-5#2': '896175f4', 'T-6#1': '76d6a566', 'T-6#2': '0b775e0c', 'T-7#1': '95dd3d78', 'T-7#2': '359b3198',
    'T-8#1': '262d3758', 'T-8#2': 'd9ec4e66', 'T-9#1': 'b4aa3b21', 'T-10#1': '166f6873', 'T-10#2': 'd364488d', 'T-10#3': '7a17b7c9',
    'T-11#1': 'e327966e', 'T-11#2': 'acb78395', 'T-11#3': 'a27a52a1', 'T-12#1': '1d57b73d', 'T-13#1': '868a5a4b', 'T-13#2': '4e8018fd',
    'T-13#3': '19d3b1ea', 'T-14#1': '7eb9b01c', 'T-14#2': 'c72dbde4', 'T-15#1': '960f851f', 'T-15#2': '2ea63244', 'T-16#1': 'f62ec818',
    'T-17#1': '61d02e93', 'T-17#2': 'b6cd9e1c', 'T-18#1': '30db8537', 'T-18#2': '74292d23', 'T-19#1': 'c889f82c', 'T-19#2': '209ff409',
    'T-20#1': '9344cc7d', 'T-21#1': '9479c675', 'T-21#2': '47d691c6', 'T-22#1': '492c4786', 'T-22#2': '6dc43b58', 'T-23#1': '65e57f20',
    'T-24#1': '3b7b32cf', 'T-25#1': 'a9531cd4', 'T-25#2': '3849f697', 'T-25#3': 'fe36a84c', 'T-26#1': 'ea8d1ce8', 'T-26#2': '7da20620',
    'T-27#1': '4d131a18', 'T-27#2': 'd90d77a0', 'T-28#1': 'c16b2e75', 'T-28#2': 'a29483a7', 'T-29#1': '298f5369', 'T-29#2': '454d818a',
    'T-29#3': 'd06ae8cc', 'T-30#1': 'd5b3210a', 'T-30#2': '29c16f50', 'T-31#1': '6ccb112a', 'T-31#2': '5a44753f', 'T-31#3': 'fe88a580',
    'T-32#1': '5d45cd97', 'T-32#2': '4ab60ae0', 'T-33#1': 'e698565d', 'T-33#2': 'be086d0b', 'T-33#3': 'dd65f589', 'T-34#1': 'd8ab4f7d',
    'T-34#2': '5cc62d56', 'T-35#1': '1f36afea', 'T-35#2': '280d41d0', 'T-35#3': 'd5640d46', 'T-36#1': 'f56cc9f0', 'T-36#2': '1c25f37a',
    'T-37#1': '0edfc62c', 'T-37#2': '82e0857f', 'T-38#1': '4c23b75b', 'T-38#2': '4848cf88', 'T-39#1': 'c2480fea', 'T-39#2': '7353fdee',
    'T-40#1': '078fe747', 'T-40#2': 'a2033a95', 'T-41#1': '09ef0a2a', 'T-41#2': '264841d4', 'T-41#3': '36b5bbed', 'T-42#1': '90057026',
    'T-42#2': '6ebf6628',
}

const TRIAGE_PINS: Pin[] = [
    { options: undefined, hashes: {
        'T-1': '898c77d2', 'T-2': '1770c9c5', 'T-3': 'd645294a', 'T-4': '5238e0e1', 'T-5': 'db253650', 'T-6': '0faae3ef',
        'T-7': 'dadeb7f8', 'T-8': 'f959ddba', 'T-9': 'b257f0ae', 'T-10': '61a7474a', 'T-11': '52d18167', 'T-12': '640f447e',
        'T-13': '4a81ba61', 'T-14': '85a51d9e', 'T-15': '6a6c279b', 'T-16': '29424e40', 'T-17': 'a94543b0', 'T-18': '68d87700',
        'T-19': 'c36f93ab', 'T-20': '19f08999', 'T-21': '53715ec5', 'T-22': 'f4a99eee', 'T-23': '38bf6e4d', 'T-24': 'dbdc39e0',
        'T-25': '7a201487', 'T-26': 'b01739a0', 'T-27': '5a293f1c', 'T-28': '6c24e6b8', 'T-29': 'af0836bb',
        'T-30': 'ea30f583', 'T-31': '9874ede5', 'T-32': 'cffadbfc',
        'T-33': '95179aff', 'T-34': 'e0069b0b', 'T-35': '1d167dff', 'T-36': '0584fdaf', 'T-37': 'c763fb4f', 'T-38': 'ffc2d197', 'T-39': 'ac8d9021', 'T-40': '03fbbf23',
        'T-41': '059cfd57', 'T-42': '74c7efbe',
    } },
]

// Triage's branch under its `consequencesSuppressed` arm, from 2026-11-26: each securing on its taker's line, with no fact word. The cells with no securing
// keep actsEnabled's pins.
const TRIAGE_CONSEQUENCES_SUPPRESSED_PINS: Record<string, string> = {
    'T-1': 'c452fc97', 'T-2': 'e39161e4', 'T-3': '112d9521', 'T-4': '546b390c', 'T-5': '2f40ed77', 'T-6': '9dc95a82',
    'T-7': 'd4174b56', 'T-8': 'f959ddba', 'T-9': 'b37437b9', 'T-10': 'fe79c4fa', 'T-11': '829551fd', 'T-12': '8b45ae59',
    'T-13': '90a4d2b0', 'T-14': 'bc5c240d', 'T-15': 'ab189bc4', 'T-16': '0430db53', 'T-17': 'a94543b0', 'T-18': '68d87700',
    'T-19': 'c36f93ab', 'T-20': '19f08999', 'T-21': '53715ec5', 'T-22': 'f4a99eee', 'T-23': '38bf6e4d', 'T-24': 'dbdc39e0',
    'T-25': 'e925d802', 'T-26': 'b01739a0', 'T-27': '5a293f1c', 'T-28': '6c24e6b8', 'T-29': 'af0836bb',
    'T-30': 'ea30f583', 'T-31': 'd7a1c61b', 'T-32': '77937191',
    'T-33': '95179aff', 'T-34': '689ec748', 'T-35': '643d6ed5', 'T-36': '0584fdaf', 'T-37': 'c763fb4f', 'T-38': 'ffc2d197', 'T-39': 'ac8d9021', 'T-40': '03fbbf23',
    'T-41': '059cfd57', 'T-42': '74c7efbe',
}

// Triage's reach alone, from 2026-11-27, on its `consequencesCaused` wording: what moving a secured end drags along, nothing it spares. The cells with no
// securing keep consequencesSuppressed's pins.
const TRIAGE_REACH_PINS: Record<string, string> = {
    ...TRIAGE_CONSEQUENCES_SUPPRESSED_PINS,
    'T-1': '3e884dbe', 'T-2': '55df489e', 'T-3': 'e3b03c38', 'T-4': '75cd0668', 'T-5': '450a4658', 'T-6': '5e0308ff',
    'T-7': '8dff882c', 'T-9': '6dd3590f', 'T-10': '16867a12', 'T-11': '3dbb8d27', 'T-12': 'd91eac37', 'T-13': '75dd65eb',
    'T-14': 'bb498f9f', 'T-15': '2beefbe1', 'T-16': '46a8d9ad', 'T-25': 'f969278a', 'T-31': 'fcd87083', 'T-32': 'a4db266b',
    'T-34': '94136c44', 'T-35': '49c794b4', 'T-36': '0584fdaf', 'T-37': 'c763fb4f', 'T-38': 'ffc2d197', 'T-39': 'ac8d9021', 'T-40': '03fbbf23',
    'T-41': '059cfd57', 'T-42': '74c7efbe',
}

// triageReach's `withoutCarry` arm, from 2026-11-28: `consequencesCaused` with no carry sentence, so every cell moves.
const TRIAGE_REACH_WITHOUT_CARRY_PINS: Record<string, string> = {
    'T-1': '6d891908', 'T-2': 'e558e998', 'T-3': 'feddaba9', 'T-4': 'bc412ea8', 'T-5': 'af8b363a', 'T-6': '6d0260c0',
    'T-7': '82030873', 'T-8': '4a9848d9', 'T-9': '5127fd07', 'T-10': '8b81e295', 'T-11': '542d98d3', 'T-12': '144c729e',
    'T-13': '769e1dcf', 'T-14': '573db2c0', 'T-15': '800ab7f9', 'T-16': '69c47cef', 'T-17': '1b61f89d', 'T-18': '5b560781',
    'T-19': '1e73d404', 'T-20': 'c3987f3b', 'T-21': 'a390bd7e', 'T-22': '754b9b5a', 'T-23': '737a84d2', 'T-24': '15d04940',
    'T-25': '6bedc5a4', 'T-26': 'f9ca0316', 'T-27': '6623fbbb', 'T-28': '41701acd', 'T-29': '2c852798',
    'T-30': '636f211e', 'T-31': 'dda62025', 'T-32': '7023bd80',
    'T-33': '5b8afaae', 'T-34': '0e47f219', 'T-35': 'd323ceff', 'T-36': 'b93dd64d', 'T-37': 'dd0fb6e9', 'T-38': '90a3af93', 'T-39': '820246f2', 'T-40': 'ab1fe96c',
    'T-41': '16733cc3', 'T-42': '735bb754',
}

const PINS: Record<string, Pin[]> = {
    'ruleCell': [
        { options: undefined, hashes: {
            'OC-1': 'ebbc4662', 'OC-6/tilted': '735d3891', 'OC-6/stays': '99fc6b02', 'OC-30/2/tipped': '9561e60e', 'OC-30/2/together': '999e11ef', 'OC-30/2/slides': 'add14926',
            'OC-19/voided': '5b992a65', 'OC-19/glued': 'fa7505ca', 'OC-20': 'e47be6cd',
        } },
        { options: { scene: 'judgeRules' }, hashes: {
            'OC-1': 'f79ad325', 'OC-6/tilted': 'ba292b86', 'OC-6/stays': '0cdce2bc', 'OC-30/2/tipped': '41b5656c', 'OC-30/2/together': 'ee33fa23', 'OC-30/2/slides': 'fea4586d',
            'OC-19/voided': '67667e2d', 'OC-19/glued': '60b1c836', 'OC-20': '16ef5c8a',
        } },
    ],
    'nonRuleCell': [
        { options: undefined, hashes: {
            'OC-11': '684a864c', 'OC-18': 'c52ec605', 'OC-3': 'cf41375b', 'OC-1': '4d3b8751', 'OC-2': '3cdd809c', 'OC-20': '5a6d3748',
            'OC-6': '91a5b01a', 'OC-30/h5': '39778328', 'OC-30/h7': 'af8996af', 'OC-30/h10': 'a464d243', 'OC-9': '177d4442',
        } },
        { options: { scene: 'explicit' }, hashes: {
            'OC-11': '082f340d', 'OC-18': '49f413d8', 'OC-3': 'b5dc3eca', 'OC-1': 'ebd7dd76', 'OC-2': 'cbd55f39', 'OC-20': 'dd950e89',
            'OC-6': '8b233f25', 'OC-30/h5': 'f083fcc2', 'OC-30/h7': '93d47acb', 'OC-30/h10': 'ba555576', 'OC-9': 'f973c3f5',
        } },
    ],
    'playByPlay': [
        { options: undefined, hashes: {
            'OC-1': '1395e48e', 'OC-1b': '7bfddef2', 'OC-6': '144e5e15', 'OC-6/command': '75d624f0', 'OC-19': '2f1e1d3e', 'OC-20': 'bfb8a376',
            'OC-20/concession': 'bfb8a376', 'OC-20/proposed': 'bfb8a376',
        } },
        { options: { scene: 'judge' }, hashes: {
            'OC-1': '55b88438', 'OC-1b': '308e1cb9', 'OC-6': 'd130f013', 'OC-6/command': '888e8c91', 'OC-19': '8961fc76', 'OC-20': '42c4313e',
            'OC-20/concession': '42c4313e', 'OC-20/proposed': '42c4313e',
        } },
    ],
    'consequences': [
        { options: undefined, hashes: {
            'OC-30/2': 'c639e8eb', 'OC-1': '030c1940', 'cup': '8bb8636c', 'OC-1/teapot1': 'ad08de90',
        } },
        { options: { scene: 'judge' }, hashes: {
            'OC-30/2': '30ffac46', 'OC-1': '548b1777', 'cup': '59facc11', 'OC-1/teapot1': '5766fcfe',
        } },
    ],
    'stepConsiderations': [
        { options: undefined, hashes: {
            'OC-11': '684a864c', 'OC-18': 'c52ec605', 'OC-3': 'cf41375b', 'OC-1': '4d3b8751', 'OC-2': '3cdd809c', 'OC-20': '5a6d3748',
            'OC-6': '91a5b01a', 'OC-30/h5': '39778328', 'OC-30/h7': 'af8996af', 'OC-30/h10': 'a464d243', 'OC-9': '177d4442',
        } },
    ],
    'trial/against': [
        { options: undefined, hashes: {
            'OC-11': '684a864c', 'OC-18': 'c52ec605', 'OC-3': 'cf41375b', 'OC-1': '4d3b8751', 'OC-2': '3cdd809c', 'OC-20': '5a6d3748',
            'OC-6': '91a5b01a', 'OC-30/h5': '39778328', 'OC-30/h7': 'af8996af', 'OC-30/h10': 'a464d243', 'OC-9': '177d4442',
        } },
        { options: { securing: 'omitted' }, hashes: {
            'OC-11': 'dd44f7a3', 'OC-18': 'c5cc8c32', 'OC-3': '2c87ce0b', 'OC-1': 'f87a3dbe', 'OC-2': '4e64c3a2', 'OC-20': 'ce09dbbf',
            'OC-6': 'e0b2344a', 'OC-30/h5': '0ce4c4e3', 'OC-30/h7': '75731acb', 'OC-30/h10': 'a3e913ac', 'OC-9': '177d4442',
        } },
        { options: { securing: 'known', scene: 'explicit' }, hashes: {
            'OC-11': '082f340d', 'OC-18': '49f413d8', 'OC-3': 'b5dc3eca', 'OC-1': 'ebd7dd76', 'OC-2': 'cbd55f39', 'OC-20': 'dd950e89',
            'OC-6': '8b233f25', 'OC-30/h5': 'f083fcc2', 'OC-30/h7': '93d47acb', 'OC-30/h10': 'ba555576', 'OC-9': 'f973c3f5',
        } },
        { options: { securing: 'omitted', scene: 'explicit' }, hashes: {
            'OC-11': 'e09f70d4', 'OC-18': 'c636ab09', 'OC-3': '52b0692f', 'OC-1': 'f5976d26', 'OC-2': '1c433b1b', 'OC-20': '9b4cc6ab',
            'OC-6': 'd802e915', 'OC-30/h5': '6657312a', 'OC-30/h7': '6efc1b96', 'OC-30/h10': '89154328', 'OC-9': 'f973c3f5',
        } },
    ],
    'trial/rebuttal': [
        { options: { upstream: 'golden' }, hashes: {
            'OC-11': '396071e5', 'OC-18': 'ec4fb9aa', 'OC-3': '2927c178', 'OC-1': '15e55631', 'OC-2': 'cb734fad', 'OC-20': 'e8f2edc8',
            'OC-6': '31e993df', 'OC-30/h5': '1cad64ef', 'OC-30/h7': 'f3e97830', 'OC-30/h10': 'f3ead215', 'OC-9': 'a2b65689',
        } },
        { options: { upstream: 'lifted' }, hashes: {
            'OC-11': '1d9993f4', 'OC-18': 'dc3aca76', 'OC-3': '69ba0893', 'OC-1': 'af40964c', 'OC-2': '47be4ffa', 'OC-20': '08aa0e65',
            'OC-6': 'dbfdecde', 'OC-30/h5': '65fe58b6', 'OC-30/h7': 'fe8d4d82', 'OC-30/h10': '2c308588', 'OC-9': '9613c0b8',
        } },
    ],
    'trial/verdict': [
        { options: { upstream: 'lifted' }, hashes: {
            'OC-11': '8ebd4108', 'OC-18': '51b7dab0', 'OC-3': 'c8bf6c6a', 'OC-1': '4537a28b', 'OC-2': 'cadf70e7', 'OC-20': '059ef63b',
            'OC-6': '1deb2603', 'OC-30/h5': 'fb128d59', 'OC-30/h7': 'aff63480', 'OC-30/h10': '2056f2ca', 'OC-9': '4006128c',
        } },
        { options: { upstream: 'lifted', scene: 'explicit' }, hashes: {
            'OC-11': '32198a7c', 'OC-18': '11ec6f48', 'OC-3': 'f3ae9de9', 'OC-1': '8ea202cc', 'OC-2': '5c0c02b6', 'OC-20': '87e8d5db',
            'OC-6': 'e209951a', 'OC-30/h5': 'c66005ea', 'OC-30/h7': '1c81ae52', 'OC-30/h10': 'e6d87c32', 'OC-9': '75d0b3f2',
        } },
    ],
    'trial/ruling': [
        { options: { upstream: 'golden' }, hashes: {
            'OC-11': '085c0190', 'OC-18': 'f0f014e3', 'OC-3': '220a5dd0', 'OC-1': 'b9af03e6', 'OC-2': 'cec6135f', 'OC-20': 'e94016ef',
            'OC-6': '3060577f', 'OC-30/h5': '1a12088c', 'OC-30/h7': 'e73f1098', 'OC-30/h10': 'f7dca1ca', 'OC-9': 'ba282cac',
        } },
        { options: { upstream: 'lifted' }, hashes: {
            'OC-11': '9ccc67e7', 'OC-18': 'd7108252', 'OC-3': '28ea3818', 'OC-1': '71bc62a6', 'OC-2': '1659a5ef', 'OC-20': 'aa314e0c',
            'OC-6': '038c1ced', 'OC-30/h5': '9e37e488', 'OC-30/h7': '62d7031d', 'OC-30/h10': '09b1b46a', 'OC-9': '1076083d',
        } },
    ],
    'sceneReading': [
        { options: { scene: 'judge' }, hashes: {
            'R-1': 'f1e13bc7', 'R-3': 'ad0206fa', 'R-4': '4c69997e', 'R-5': '976af083', 'R-6': '838628ab', 'R-7': '794d9e27',
            'R-8': '056ccd09', 'R-9': 'c4cb11ad',
        } },
        { options: { scene: 'explicit' }, hashes: {
            'R-1': '4d38d66f', 'R-3': '55bef4a3', 'R-4': '8659db52', 'R-5': '3cb2f5c4', 'R-6': 'de89e6ce', 'R-7': '9698e364',
            'R-8': 'cf1a21f5', 'R-9': '8589c11f',
        } },
    ],
    'triageGrounding': [{ options: undefined, hashes: TRIAGE_GROUNDING_PINS }],
    // Its own wording's `actsEnabled` arm, from 2026-11-26: each securing as what it lets things do. The cells with no securing keep triage's pins.
    'triageBranch': [...TRIAGE_PINS, { options: { scene: 'actsEnabled' }, hashes: {
        'T-1': '6ef0a4d8', 'T-2': 'fca1518b', 'T-3': '833fc9b8', 'T-4': '3d5f6bc1', 'T-5': 'b7ec2a9f', 'T-6': '4859d6fa',
        'T-7': 'cc8d13a0', 'T-8': 'f959ddba', 'T-9': '2a4aa5bc', 'T-10': '36e1e9e6', 'T-11': 'c8fd4f79', 'T-12': 'b63552fd',
        'T-13': 'bd6f69ee', 'T-14': '10fcdabf', 'T-15': 'a5ddc44e', 'T-16': '15e44c07', 'T-17': 'a94543b0', 'T-18': '68d87700',
        'T-19': 'c36f93ab', 'T-20': '19f08999', 'T-21': '53715ec5', 'T-22': 'f4a99eee', 'T-23': '38bf6e4d', 'T-24': 'dbdc39e0',
        'T-25': 'f3c4d7bc', 'T-26': 'b01739a0', 'T-27': '5a293f1c', 'T-28': '6c24e6b8', 'T-29': 'af0836bb',
        'T-30': 'ea30f583', 'T-31': '84672de9', 'T-32': '7fb45ead',
        'T-33': '95179aff', 'T-34': '80eaf091', 'T-35': 'd4d9d960', 'T-36': '0584fdaf', 'T-37': 'c763fb4f', 'T-38': 'ffc2d197', 'T-39': 'ac8d9021', 'T-40': '03fbbf23',
        'T-41': '059cfd57', 'T-42': '74c7efbe',
    } }, { options: { scene: 'consequencesSuppressed' }, hashes: TRIAGE_CONSEQUENCES_SUPPRESSED_PINS },
    // Its `relationsOnly` arm, from 2026-11-30 (B19): `consequencesSuppressed` with no carry sentence.
    { options: { scene: 'relationsOnly' }, hashes: {
        'T-1': 'f08dc507', 'T-2': 'a35520c4', 'T-3': 'd2ee02eb', 'T-4': 'f0fb1b10', 'T-5': 'ab683b54', 'T-6': '0be2c8b2',
        'T-7': 'edd12d1d', 'T-8': '4a9848d9', 'T-9': '6abb4fa1', 'T-10': 'b4fa2620', 'T-11': 'cdd21a65', 'T-12': '6c406ec3',
        'T-13': 'f683c9ad', 'T-14': '575f87d9', 'T-15': '60330d47', 'T-16': '193c1822', 'T-17': '1b61f89d', 'T-18': '5b560781',
        'T-19': '1e73d404', 'T-20': 'c3987f3b', 'T-21': 'a390bd7e', 'T-22': '754b9b5a', 'T-23': '737a84d2', 'T-24': '15d04940',
        'T-25': '844e9d91', 'T-26': 'f9ca0316', 'T-27': '6623fbbb', 'T-28': '41701acd', 'T-29': '2c852798', 'T-30': '636f211e',
        'T-31': '2399d6fd', 'T-32': '2012b980', 'T-33': '5b8afaae', 'T-34': '4299f707', 'T-35': 'a6c08ccc', 'T-36': 'b93dd64d', 'T-37': 'dd0fb6e9', 'T-38': '90a3af93', 'T-39': '820246f2', 'T-40': 'ab1fe96c',
        'T-41': '16733cc3', 'T-42': '735bb754',
    } },
    // Its `plainCarry` arm, from 2026-11-30 (B18): `consequencesSuppressed` with each carry sentence the fact alone, no exception.
    { options: { scene: 'plainCarry' }, hashes: {
        'T-1': '12ff0b57', 'T-2': 'e8f11b8b', 'T-3': '8ec7f812', 'T-4': 'c88a8e69', 'T-5': '2d91fd15', 'T-6': '794abb77',
        'T-7': '9fa2b0c8', 'T-8': 'e2b5df22', 'T-9': 'b305af98', 'T-10': '8b76cdf3', 'T-11': '696086b2', 'T-12': '8aab302a',
        'T-13': 'f3a399f2', 'T-14': '17f76309', 'T-15': '2bf4362b', 'T-16': '662a6c82', 'T-17': '002788d4', 'T-18': '7ebca5f8',
        'T-19': 'bea80e75', 'T-20': '1abe7b18', 'T-21': 'ce23dfb4', 'T-22': '170869e6', 'T-23': '88863f43', 'T-24': '7e672609',
        'T-25': '59a469a4', 'T-26': '3fc3c689', 'T-27': 'e4795a38', 'T-28': '7c18fe84', 'T-29': '208cb215', 'T-30': '01f5c7a5',
        'T-31': 'd411254b', 'T-32': 'f8f089c8', 'T-33': '59b00037', 'T-34': '84bb0cff', 'T-35': '5c3ea6ee', 'T-36': '1e9f4967', 'T-37': '5da80f5e', 'T-38': '39dd7831', 'T-39': 'f46458bf', 'T-40': 'a750b856',
        'T-41': '4836e888', 'T-42': '7c55d39a',
    } }],
    // triageParse (AGENT.triageParseGrounding.planning.md, Slice 1), pinned as added 2026-12-07 and re-pinned the same day for the command
    // alone (`The command:`, no plan wrapper; the user's): no scene, so rows sharing a command share a pin.
    'triageParse': [{ options: undefined, hashes: {
        'T-1': '2cafae49', 'T-2': 'c81f3a1f', 'T-3': '3c1a91d0', 'T-4': 'fce94a98', 'T-5': 'd53ca05f', 'T-6': 'd53ca05f',
        'T-7': 'e6b0bed4', 'T-8': 'd53ca05f', 'T-9': 'b3d095cf', 'T-10': '43e32d5b', 'T-11': '50d87bb2', 'T-12': 'c81f3a1f',
        'T-13': 'd7f84e69', 'T-14': 'a5d1c94f', 'T-15': '7bbfdbc7', 'T-16': '83fa5667', 'T-17': '2cafae49', 'T-18': 'c8d92c3b',
        'T-19': '76bd8d84', 'T-20': 'c81f3a1f', 'T-21': '3d948cb0', 'T-22': 'cbc11859', 'T-23': '34a2f86f', 'T-24': '2cafae49',
        'T-25': '9b9c4b63', 'T-26': '8d40d937', 'T-27': '7228197d', 'T-28': '3ad715e9', 'T-29': 'dd4465d6', 'T-30': 'd6a8327b',
        'T-31': 'fbf384f1', 'T-32': '85da95cf', 'T-33': '20132662', 'T-34': '4377c750', 'T-35': '0afe09f3', 'T-36': 'b4222518',
        'T-37': 'f4bbb7c9', 'T-38': '0c0819e3', 'T-39': '3b7714bb', 'T-40': '89554bde', 'T-41': 'cbc11859', 'T-42': '7228197d',
    } }],
    // triageGroundingOnParse (AGENT.triageParseGrounding.planning.md, Slice 3), pinned as added 2026-12-08: a fanned piece, each call pinned
    // under its row and key (the brace's place, from 1), on G60's base replies as parse's. Its default became the things alone (TP-11,
    // 2026-12-08), pinned then; the explicit arm keeps the hashes the piece was added with.
    'triageGroundingOnParse': [
        { options: g60Upstream(), label: 'G60 base replies as parse\'s, the things alone', hashes: TRIAGE_GROUNDING_ON_PARSE_THINGS_PINS },
        { options: { ...g60Upstream(), scene: 'explicit' }, label: 'G60 base replies as parse\'s, explicit', hashes: TRIAGE_GROUNDING_ON_PARSE_PINS },
    ],
    'triageSuitability': [
        { options: gs3bSuitabilityOptions(), label: 'Gs3B match replies by key, placeholder texts', hashes: TRIAGE_SUITABILITY_PINS },
        { options: { ...gs3bSuitabilityOptions(), phrase: 'acts', others: 'filled' }, label: 'Gs3B, the acts filled', hashes: TRIAGE_SUITABILITY_ACTS_FILLED_PINS },
    ],
    'triageReach': [{ options: undefined, hashes: TRIAGE_REACH_PINS }, { options: { scene: 'withoutCarry' }, hashes: TRIAGE_REACH_WITHOUT_CARRY_PINS }],
}

// The registry's pieces, and triage's out of it that the graph's nodes still render through (`unregisteredPieces.ts`, 2026-12-14): their
// pins hold the graph's prompts byte for byte. The single call's pins went with it.
const registered: [string, RegisteredPiece][] = Object.entries({ ...pieces, ...unregisteredTriagePieces }).flatMap(([name, entry]): [string, RegisteredPiece][] => (
    entry.kind === 'family' ? Object.entries(entry.stages).map(([stage, piece]): [string, RegisteredPiece] => [`${name}/${stage}`, piece]) : [[name, entry]]
))

const hashes = async (piece: RegisteredPiece, named: unknown): Promise<Record<string, string>> => {
    const options = piece.parseOptions(named)
    if (typeof options === 'string') {
        throw new Error(options)
    }
    const rendered = await Promise.all(Object.keys(piece.cells).map(async (id) => (await cellRenders(piece, id, options)).map(({ key, rendered: text }): [string, string] => [key === undefined ? id : `${id}#${key}`, textHash(text)])))
    return Object.fromEntries(rendered.flat())
}

describe("every piece's render, pinned before the scene side joined the views", () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {})
        jest.spyOn(console, 'info').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    it('pins every registered piece and every unregistered triage piece, and only those', () => {
        expect(Object.keys(PINS).sort()).toEqual(registered.map(([id]) => id).sort())
    })

    it.each(registered.flatMap(([id, piece]) => (PINS[id] ?? []).map(({ options, label, hashes: pinned }): [string, string, RegisteredPiece, unknown, Record<string, string>] => [id, label ?? JSON.stringify(options ?? null), piece, options, pinned])))(
        '%s under %s renders as pinned',
        async (_id, _label, piece, options, pinned) => {
            expect(await hashes(piece, options)).toEqual(pinned)
        },
    )
})
