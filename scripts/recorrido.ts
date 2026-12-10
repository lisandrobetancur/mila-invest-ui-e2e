/**
 * Recorrido corto: borra los reportes, corre cuatro escenarios que cruzan el
 * flujo principal (entrar → depositar → comprar → ver la actividad) y abre el
 * reporte de Serenity/JS en Chrome, pasen o fallen.
 *
 * ```bash
 * npm run recorrido:web
 * npm run recorrido:mobile
 * ```
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const PROYECTOS: Record<string, string> = {
    web: 'desktop-chromium',
    mobile: 'mobile-chromium',
};

/** Un escenario por tramo del flujo. Se buscan por título, así que si uno se renombra hay que tocarlo acá. */
const ESCENARIOS = [
    'entra con la cuenta demo',
    'deposita un monto sugerido',
    'compra con saldo suficiente',
    'la compra y su comisión quedan en los movimientos',
];

const REPORTE = resolve(process.cwd(), 'reports/serenity-js/index.html');

function abrirEnChrome(archivo: string): void {
    const intentos: [string, string[]][] =
        process.platform === 'darwin'
            ? [['open', ['-a', 'Google Chrome', archivo]], ['open', [archivo]]]
            : process.platform === 'win32'
              ? [['cmd', ['/c', 'start', '', 'chrome', archivo]], ['cmd', ['/c', 'start', '', archivo]]]
              : [['google-chrome', [archivo]], ['chromium', [archivo]], ['xdg-open', [archivo]]];

    const probar = ([comando, args]: [string, string[]], resto: [string, string[]][]): void => {
        const proceso = spawn(comando, args, { detached: true, stdio: 'ignore' });
        proceso.on('error', () => {
            if (resto.length > 0) {
                probar(resto[0], resto.slice(1));
            } else {
                console.error(`No pude abrir un navegador. El reporte está en ${archivo}`);
            }
        });
        proceso.unref();
    };
    probar(intentos[0], intentos.slice(1));
}

const proyecto = PROYECTOS[process.argv[2] ?? ''];
if (!proyecto) {
    console.error(`Uso: tsx scripts/recorrido.ts <${Object.keys(PROYECTOS).join('|')}>`);
    process.exit(2);
}

for (const carpeta of ['reports', 'playwright-report', 'test-results']) {
    rmSync(resolve(process.cwd(), carpeta), { recursive: true, force: true });
}

const corrida = spawnSync(
    process.execPath,
    [
        resolve(process.cwd(), 'node_modules/@playwright/test/cli.js'),
        'test',
        `--project=${proyecto}`,
        '--grep',
        ESCENARIOS.join('|'),
    ],
    { stdio: 'inherit' },
);

if (existsSync(REPORTE)) {
    abrirEnChrome(REPORTE);
} else {
    console.error(`La corrida no dejó reporte en ${REPORTE}`);
}

process.exitCode = corrida.status ?? 1;
