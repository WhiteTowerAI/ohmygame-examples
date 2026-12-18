import { tr } from './i18n';

export type BootFailure = 'unsupported' | 'error';

export function canRun(webgpu: boolean): boolean {
  if (webgpu) return 'gpu' in navigator;

  const gl = document.createElement('canvas').getContext('webgl2');

  gl?.getExtension('WEBGL_lose_context')?.loseContext();

  return gl !== null;
}

export function bootDone(): void {
  const boot = document.getElementById('boot');

  if (!boot) return;
  boot.classList.add('out');
  boot.addEventListener('transitionend', () => boot.remove(), { once: true });
  setTimeout(() => boot.remove(), 800);
}

export function bootFail(kind: BootFailure, detail = ''): void {
  const boot = document.getElementById('boot');

  if (!boot) return;
  const headline = document.createElement('h1');
  const body = document.createElement('p');
  const actions = document.createElement('div');

  headline.textContent =
    kind === 'unsupported'
      ? tr('当前环境未开启 3D 硬件加速', "The lights won't come on here")
      : tr('启动时遇到问题', 'Something went wrong');
  body.className = 'body';
  body.textContent =
    kind === 'unsupported'
      ? tr(
          'Night Run 需要 WebGL 2 或 WebGPU 渲染能力。请在 Chrome、Edge、Firefox 或 Safari 中开启硬件加速后重试。',
          'NIGHT RUN needs WebGL 2 or WebGPU, and this browser has them turned off or blocked. Try a recent browser with hardware acceleration enabled.',
        )
      : tr('Night Run 在初始化渲染引擎时遇到异常。', 'NIGHT RUN hit an error while starting.');
  actions.className = 'actions';

  const reload = document.createElement('button');
  reload.type = 'button';
  reload.textContent = tr('重新加载', 'Reload');
  reload.addEventListener('click', () => location.reload(), { once: true });
  actions.appendChild(reload);

  const parts: HTMLElement[] = [headline, body];

  if (detail) {
    const error = document.createElement('p');

    error.className = 'error';
    error.textContent = detail;
    parts.push(error);
  }
  parts.push(actions);
  boot.classList.add('fail');
  boot.querySelector('.lamps')?.remove();
  boot.querySelector('.message')?.replaceChildren(...parts);
  (actions.firstElementChild as HTMLElement | null)?.focus();
}
