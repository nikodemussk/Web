import { createRoot } from 'react-dom/client';
import { Hud } from './hud.tsx';
import { KitchenBar } from './kitchen.tsx';
import { Menu } from './menu.tsx';
import type { UiActions, UiModel } from './model.ts';
import './ui.css';

function Screen({ model, actions }: { model: UiModel; actions: UiActions }) {
  switch (model.screen) {
    case 'loading':
      return (
        <main className="cover">
          <h1>Rotten Diner</h1>
          <progress value={model.share} aria-label="Opening the kitchen" />
        </main>
      );
    case 'failed':
      return <main className="cover"><h1>The kitchen did not open</h1><p>{model.reason}</p></main>;
    case 'game':
      return (
        <>
          {model.session.phase === 'playing' && <Hud session={model.session} actions={actions} />}
          {model.session.phase === 'kitchen' && <KitchenBar session={model.session} actions={actions} />}
          <Menu session={model.session} fps={model.fps} actions={actions} />
        </>
      );
  }
}

export function createUi(host: HTMLElement, actions: UiActions): (model: UiModel) => void {
  const root = createRoot(host);
  return (model) => root.render(<Screen model={model} actions={actions} />);
}
