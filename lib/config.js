'use strict';
/*
    This module contains configuration data iobroker.repochecker

*/

const common = require('./common.js');

const allowedLanguages = ['en', 'de', 'ru', 'pt', 'nl', 'fr', 'it', 'es', 'pl', 'uk', 'zh-cn'];

const requiredLanguages = [
    'en',
    'de',
    //    'xx' // TESTING ONLY
];

const allowedLicenses = [
    '0BSD',
    'AAL',
    'Abstyles',
    'Adobe-2006',
    'Adobe-Glyph',
    'ADSL',
    'AFL-1.1',
    'AFL-1.2',
    'AFL-2.0',
    'AFL-2.1',
    'AFL-3.0',
    'Afmparse',
    'AGPL-1.0-only',
    'AGPL-1.0-or-later',
    'AGPL-3.0-only',
    'AGPL-3.0-or-later',
    'Aladdin',
    'AMDPLPA',
    'AML',
    'AMPAS',
    'ANTLR-PD',
    'Apache-1.0',
    'Apache-1.1',
    'Apache-2.0',
    'APAFML',
    'APL-1.0',
    'APSL-1.0',
    'APSL-1.1',
    'APSL-1.2',
    'APSL-2.0',
    'Artistic-1.0-cl8',
    'Artistic-1.0-Perl',
    'Artistic-1.0',
    'Artistic-2.0',
    'Bahyph',
    'Barr',
    'Beerware',
    'BitTorrent-1.0',
    'BitTorrent-1.1',
    'Borceux',
    'BSD-1-Clause',
    'BSD-2-Clause-FreeBSD',
    'BSD-2-Clause-NetBSD',
    'BSD-2-Clause-Patent',
    'BSD-2-Clause',
    'BSD-3-Clause-Attribution',
    'BSD-3-Clause-Clear',
    'BSD-3-Clause-LBNL',
    'BSD-3-Clause-No-Nuclear-License-2014',
    'BSD-3-Clause-No-Nuclear-License',
    'BSD-3-Clause-No-Nuclear-Warranty',
    'BSD-3-Clause',
    'BSD-4-Clause-UC',
    'BSD-4-Clause',
    'BSD-Protection',
    'BSD-Source-Code',
    'BSL-1.0',
    'bzip2-1.0.5',
    'bzip2-1.0.6',
    'Caldera',
    'CATOSL-1.1',
    'CC-BY-1.0',
    'CC-BY-2.0',
    'CC-BY-2.5',
    'CC-BY-3.0',
    'CC-BY-4.0',
    'CC-BY-NC-1.0',
    'CC-BY-NC-2.0',
    'CC-BY-NC-2.5',
    'CC-BY-NC-3.0',
    'CC-BY-NC-4.0',
    'CC-BY-NC-ND-1.0',
    'CC-BY-NC-ND-2.0',
    'CC-BY-NC-ND-2.5',
    'CC-BY-NC-ND-3.0',
    'CC-BY-NC-ND-4.0',
    'CC-BY-NC-SA-1.0',
    'CC-BY-NC-SA-2.0',
    'CC-BY-NC-SA-2.5',
    'CC-BY-NC-SA-3.0',
    'CC-BY-NC-SA-4.0',
    'CC-BY-ND-1.0',
    'CC-BY-ND-2.0',
    'CC-BY-ND-2.5',
    'CC-BY-ND-3.0',
    'CC-BY-ND-4.0',
    'CC-BY-SA-1.0',
    'CC-BY-SA-2.0',
    'CC-BY-SA-2.5',
    'CC-BY-SA-3.0',
    'CC-BY-SA-4.0',
    'CC0-1.0',
    'CDDL-1.0',
    'CDDL-1.1',
    'CDLA-Permissive-1.0',
    'CDLA-Sharing-1.0',
    'CECILL-1.0',
    'CECILL-1.1',
    'CECILL-2.0',
    'CECILL-2.1',
    'CECILL-B',
    'CECILL-C',
    'ClArtistic',
    'CNRI-Jython',
    'CNRI-Python-GPL-Compatible',
    'CNRI-Python',
    'Condor-1.1',
    'copyleft-next-0.3.0',
    'copyleft-next-0.3.1',
    'CPAL-1.0',
    'CPL-1.0',
    'CPOL-1.02',
    'Crossword',
    'CrystalStacker',
    'CUA-OPL-1.0',
    'Cube',
    'curl',
    'D-FSL-1.0',
    'diffmark',
    'DOC',
    'Dotseqn',
    'DSDP',
    'dvipdfm',
    'ECL-1.0',
    'ECL-2.0',
    'EFL-1.0',
    'EFL-2.0',
    'eGenix',
    'Entessa',
    'EPL-1.0',
    'EPL-2.0',
    'ErlPL-1.1',
    'EUDatagrid',
    'EUPL-1.0',
    'EUPL-1.1',
    'EUPL-1.2',
    'Eurosym',
    'Fair',
    'Frameworx-1.0',
    'FreeImage',
    'FSFAP',
    'FSFUL',
    'FSFULLR',
    'FTL',
    'GFDL-1.1-only',
    'GFDL-1.1-or-later',
    'GFDL-1.2-only',
    'GFDL-1.2-or-later',
    'GFDL-1.3-only',
    'GFDL-1.3-or-later',
    'Giftware',
    'GL2PS',
    'Glide',
    'Glulxe',
    'gnuplot',
    'GPL-1.0-only',
    'GPL-1.0-or-later',
    'GPL-2.0-only',
    'GPL-2.0-or-later',
    'GPL-3.0-only',
    'GPL-3.0-or-later',
    'gSOAP-1.3b',
    'HaskellReport',
    'HPND',
    'IBM-pibs',
    'ICU',
    'IJG',
    'ImageMagick',
    'iMatix',
    'Imlib2',
    'Info-ZIP',
    'Intel-ACPI',
    'Intel',
    'Interbase-1.0',
    'IPA',
    'IPL-1.0',
    'ISC',
    'JasPer-2.0',
    'JSON',
    'LAL-1.2',
    'LAL-1.3',
    'Latex2e',
    'Leptonica',
    'LGPL-2.0-only',
    'LGPL-2.0-or-later',
    'LGPL-2.1-only',
    'LGPL-2.1-or-later',
    'LGPL-3.0-only',
    'LGPL-3.0-or-later',
    'LGPLLR',
    'Libpng',
    'libtiff',
    'LiLiQ-P-1.1',
    'LiLiQ-R-1.1',
    'LiLiQ-Rplus-1.1',
    'Linux-OpenIB',
    'LPL-1.0',
    'LPL-1.02',
    'LPPL-1.0',
    'LPPL-1.1',
    'LPPL-1.2',
    'LPPL-1.3a',
    'LPPL-1.3c',
    'MakeIndex',
    'MirOS',
    'MIT-0',
    'MIT-advertising',
    'MIT-CMU',
    'MIT-enna',
    'MIT-feh',
    'MIT',
    'MITNFA',
    'Motosoto',
    'mpich2',
    'MPL-1.0',
    'MPL-1.1',
    'MPL-2.0-no-copyleft-exception',
    'MPL-2.0',
    'MS-PL',
    'MS-RL',
    'MTLL',
    'Multics',
    'Mup',
    'NASA-1.3',
    'Naumen',
    'NBPL-1.0',
    'NCSA',
    'Net-SNMP',
    'NetCDF',
    'Newsletr',
    'NGPL',
    'NLOD-1.0',
    'NLPL',
    'Nokia',
    'NOSL',
    'Noweb',
    'NPL-1.0',
    'NPL-1.1',
    'NPOSL-3.0',
    'NRL',
    'NTP',
    'OCCT-PL',
    'OCLC-2.0',
    'ODbL-1.0',
    'ODC-By-1.0',
    'OFL-1.0',
    'OFL-1.1',
    'OGL-UK-1.0',
    'OGL-UK-2.0',
    'OGL-UK-3.0',
    'OGTSL',
    'OLDAP-1.1',
    'OLDAP-1.2',
    'OLDAP-1.3',
    'OLDAP-1.4',
    'OLDAP-2.0.1',
    'OLDAP-2.0',
    'OLDAP-2.1',
    'OLDAP-2.2.1',
    'OLDAP-2.2.2',
    'OLDAP-2.2',
    'OLDAP-2.3',
    'OLDAP-2.4',
    'OLDAP-2.5',
    'OLDAP-2.6',
    'OLDAP-2.7',
    'OLDAP-2.8',
    'OML',
    'OpenSSL',
    'OPL-1.0',
    'OSET-PL-2.1',
    'OSL-1.0',
    'OSL-1.1',
    'OSL-2.0',
    'OSL-2.1',
    'OSL-3.0',
    'PDDL-1.0',
    'PHP-3.0',
    'PHP-3.01',
    'Plexus',
    'PostgreSQL',
    'psfrag',
    'psutils',
    'Python-2.0',
    'Qhull',
    'QPL-1.0',
    'Rdisc',
    'RHeCos-1.1',
    'RPL-1.1',
    'RPL-1.5',
    'RPSL-1.0',
    'RSA-MD',
    'RSCPL',
    'Ruby',
    'SAX-PD',
    'Saxpath',
    'SCEA',
    'Sendmail-8.23',
    'Sendmail',
    'SGI-B-1.0',
    'SGI-B-1.1',
    'SGI-B-2.0',
    'SimPL-2.0',
    'SISSL-1.2',
    'SISSL',
    'Sleepycat',
    'SMLNJ',
    'SMPPL',
    'SNIA',
    'Spencer-86',
    'Spencer-94',
    'Spencer-99',
    'SPL-1.0',
    'SugarCRM-1.1.3',
    'SWL',
    'TCL',
    'TCP-wrappers',
    'TMate',
    'TORQUE-1.1',
    'TOSL',
    'TU-Berlin-1.0',
    'TU-Berlin-2.0',
    'Unicode-DFS-2015',
    'Unicode-DFS-2016',
    'Unicode-TOU',
    'Unlicense',
    'UPL-1.0',
    'Vim',
    'VOSTROM',
    'VSL-1.0',
    'W3C-19980720',
    'W3C-20150513',
    'W3C',
    'Watcom-1.0',
    'Wsuipa',
    'WTFPL',
    'X11',
    'Xerox',
    'XFree86-1.1',
    'xinetd',
    'Xnet',
    'xpp',
    'XSkat',
    'YPL-1.0',
    'YPL-1.1',
    'Zed',
    'Zend-2.0',
    'Zimbra-1.3',
    'ZPL-1.1',
    'ZPL-2.0',
    'ZPL-2.1',
];

const allowedModes = {
    none: 'this adapter will not be started',
    daemon: 'always running process (will be restarted if process exits)',
    schedule:
        'is started by schedule found in system.adapter…common.schedule - reacts on changes of .schedule by rescheduling with new state',
    once: 'his adapter will be started every time the system.adapter.. object changed. It will not be restarted after termination.',
    extension: 'this adapter provides a web extension only',
};
const allowedTypes = {
    alarm: 'security of home, car, boat, ...',
    'climate-control': 'climate, heaters, air filters, water heaters, ...',
    communication: 'deliver data for other services via RESTapi, websockets',
    'date-and-time': 'schedules, calendars, ...',
    energy: 'energy metering',
    metering: 'other, but energy metering (water, gas, oil, ...)',
    garden: 'mower, springs, ...',
    general: 'general purpose adapters, like admin, web, discovery, ...',
    geoposition: 'geo-positioning. These adapters deliver or accept the position of other objects or persons.',
    hardware: 'different multi-purpose hardware, arduino, esp, bluetooth, ...',
    household: 'vacuum-cleaner, kitchen devices, ...',
    health: 'Fitness sensors, scales, blood pressure, ...',
    infrastructure: 'Network, printers, phones, NAS, ...',
    'iot-systems': 'Other comprehensive smarthome systems (software and hardware)',
    lighting: 'light',
    logic: 'rules, scripts, parsers, scenes, ...',
    messaging: 'these adapters send and receive messages from message services: telegram, email, whatsapp, ...',
    'misc-data':
        'export/import of some unsorted information, contacts, systeminfo, gazoline prises, share curses, currents (EUR=>USD), ...',
    multimedia:
        'TV, AV Receivers, TV play boxes, Android/apple TV boxes, multi-room music, IR controls, speech input/output, ...',
    network: 'ping, network detectors, UPnP, ...',
    protocols: 'Communication protocols: MQTT,',
    storage: 'logging, data protocols, SQL/NoSQL DBs, file storage, ...',
    utility: 'different help adapters. Like backup, export/import',
    vehicle: 'cars',
    visualization: 'visualisation, like vis, material, mobile',
    'visualization-icons': 'icons for visualisation',
    'visualization-widgets': 'iobroker.vis widgets',
    weather: 'weather info, air quality, environment statistics',
};

const reservedAdapterNames = [
    'config',
    'system',
    'alias',
    'design',
    'all',
    'enum',
    'this',
    'self',
    '0_userdata',
    '_design',
];

const schemaUrls = {
    'io-package': 'https://raw.githubusercontent.com/ioBroker/ioBroker.js-controller/master/schemas/io-package.json',
    jsonConfig:
        'https://raw.githubusercontent.com/ioBroker/ioBroker.admin/master/packages/jsonConfig/schemas/jsonConfig.json',
};

const testingNodeJs = {
    // Required minimum action versions
    'ioBroker/testing-action-check': 'v2',
    'ioBroker/testing-action-adapter': 'v1',
    'ioBroker/testing-action-deploy': 'v1',

    // Node.js version requirements for non-matrix jobs
    minimumNodeVersionCheckAndLint: '22',
    recommendedNodeVersionCheckAndLint: '',
    minimumNodeVersionDeploy: '24',
    recommendedNodeVersionDeploy: '24',

    // Node.js versions for the adapter-tests matrix
    // older versions disallowed by engines clause are removed automatically
    validMatrixNodeVersions: ['22', '24', '26', '27'], // valid versions to use in testing matrix
    requiredMatrixNodeVersions: ['22', '24', '26'], // versions that MUST be present in testing matrix
    recommendedMatrixNodeVersions: ['22', '24', '26'], // recommended versions that SHOULD be added to testing matrix

    // Required operating systems for the adapter-tests matrix
    // requiredOsMatrix: ['ubuntu-latest', 'windows-latest', 'macos-latest'],
    requiredOsMatrix: ['ubuntu-latest', 'windows-latest'],
    // requiredOsSystems: ['ubuntu', 'windows', 'macos'],
    requiredOsSystems: ['ubuntu', 'windows'],
    workflowOsAliasMap: {
        ubuntu: 'ubuntu',
        windows: 'windows',
        macos: 'macos',
        linux: 'ubuntu',
        win32: 'windows',
        darwin: 'macos',
    },
    packageOsAliasMap: {
        linux: 'ubuntu',
        win32: 'windows',
        darwin: 'macos',
        ubuntu: 'ubuntu',
        windows: 'windows',
        macos: 'macos',
        win: 'windows',
        osx: 'macos',
    },
};

const npmUpdateSuggestions = {
    defaultMinimumAgeDays: 180,
    newAdapterMinimumAgeDays: 30,
    standardPackages: {
        typescript: {
            defaultMinimumAgeDays: 180,
            level: 'S',
        },
    },
    blacklistedPackages: [
        // do not check
        '@types/node',
        '@types/react-dom',
        '@mui/material',
    ],
};

function initConfig(context) {
    console.log('[init] initializing configuration');

    context.cfg = {};
    context.cfg.allowedLanguages = allowedLanguages;
    context.cfg.allowedLicenses = allowedLicenses;
    context.cfg.allowedModes = allowedModes;
    context.cfg.allowedTypes = allowedTypes;
    context.cfg.requiredLanguages = requiredLanguages;
    context.cfg.reservedAdapterNames = reservedAdapterNames;
    context.cfg.isNewAdapter = false;
    context.cfg.testingNodeJs = testingNodeJs;
    context.cfg.npmUpdateSuggestions = npmUpdateSuggestions;

    return context;
}

async function updateConfig(context) {
    console.log('[init] updating configuration');

    if (common.isLocal()) {
        context.cfg.mode = 'LOCAL';
    } else {
        context.cfg.mode = 'GITHUB';
    }

    context.cfg.onlyWWW = !!context.ioPackageJson.common?.onlyWWW;
    context.cfg.adapterMode = context.ioPackageJson.common?.mode || '';
    context.cfg.hasJsonConfig = !!(
        context.ioPackageJson.common.adminUI?.config === 'json' ||
        context.ioPackageJson.common.adminUI?.custom === 'json'
    );

    // Check for JSON5 files in the repository
    const filesList = context.filesList || (await common.getFilesList(context));
    context.filesList = filesList;
    context.cfg.usesJson5 = filesList.some(file => file.endsWith('.json5') && !file.includes('node_modules'));

    // Mark webextension mode
    context.cfg.isWebExtension = context.ioPackageJson.common.mode === 'extension';

    // detect whether the adapter uses a react based UI
    context.usesReact = await detectReact(context);

    return context;
}

// Detect whether the adapter uses a react based UI.
// React can be declared at the root package.json as well as at any package.json
// file located within a subdirectory of the repository (e.g. src, src-admin, src-widgets).
async function detectReact(context) {
    const reactPackages = ['@iobroker/adapter-react-v5', '@iobroker/gui-components', 'react'];

    // helper to check whether one of the react packages is listed within
    // the dependencies or devDependencies of a package.json object
    const dependsOnReact = packageJson => {
        for (const section of ['dependencies', 'devDependencies']) {
            const deps = packageJson[section];
            if (deps && reactPackages.some(name => deps[name])) {
                return true;
            }
        }
        return false;
    };

    let usesReact = false;

    // check the root package.json
    if (context.packageJson && dependsOnReact(context.packageJson)) {
        common.info('REACT detected at package.json');
        usesReact = true;
    }

    // check all package.json files located within subdirectories of the repository
    // (the root package.json has already been handled above and node_modules is ignored)
    const packageFiles = context.filesList.filter(
        file => file.endsWith('/package.json') && file !== '/package.json' && !file.includes('/node_modules/'),
    );
    for (const fileName of packageFiles) {
        // load the file if it has not been cached yet
        if (context[fileName] === undefined) {
            context[fileName] = await common.getFile(context, fileName);
        }

        try {
            const packageJson = JSON.parse(context[fileName]);
            if (dependsOnReact(packageJson)) {
                common.info(`REACT detected at ${fileName.slice(1)}`);
                usesReact = true;
            }
        } catch {
            common.warn(`Cannot parse ${fileName.slice(1)} while detecting react usage`);
        }
    }

    return usesReact;
}

function logEnvironment(context) {
    common.info('');
    common.info('Environment');
    common.info(`   repository ${context.repository}`);
    common.info(`   checking mode is ${context.cfg.mode}`);
    common.info(`   retrieving data from ${common.isLocal() ? `local storage` : `jsdelivr.com`}`);
    if (context.cfg.mode === 'GITHUB') {
        common.info(`   using Github SHA ${context.lastCommitSha}`);
    }
    if (context.cfg.mode === 'LOCAL') {
        common.info(`   working directors is ${process.cwd()}`);
    }
    common.info(' ');
    common.info('Configuration flags set:');
    common.info(`    hasJsonConfig : ${context.cfg.hasJsonConfig ? 'true' : 'false'}`);
    common.info(`    npmExists     : ${context.cfg.npmExists ? 'true' : 'false'}`);
    common.info(`    onlyWWW       : ${context.cfg.onlyWWW ? 'true' : 'false'}`);
    common.info(`    adapterMode   : ${context.cfg.adapterMode || '(none)'}`);
    common.info(`    isWebExtension: ${context.cfg.isWebExtension ? 'true' : 'false'}`);
    common.info(`    usesJson5     : ${context.cfg.usesJson5 ? 'true' : 'false'}`);
    common.info(`    usesReact     : ${context.usesReact ? 'true' : 'false'}`);
    common.info(`    isNewAdapter  : ${context.cfg.isNewAdapter ? 'true' : 'false'}`);
    common.info(`    strict        : ${common.isStrict() ? 'true' : 'false'}`);
    common.info(' ');

    common.info('Statistics:');
    common.info(`    cached filenames: ${context.filesList?.length || 0}`);

    // add some global verifications
    if (!context.filesList) {
        throw new Error('FATAL: context.filesList is undefined or empty');
    }

    return context;
}

exports.initConfig = initConfig;
exports.logEnvironment = logEnvironment;
exports.updateConfig = updateConfig;
exports.schemaUrls = schemaUrls;
exports.testingNodeJs = testingNodeJs;
