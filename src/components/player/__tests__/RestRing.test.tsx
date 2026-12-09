import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { RestRing } from '../RestRing';

const SIZE = 250;
const CIRCUMFERENCE = 2 * Math.PI * ((SIZE - 8) / 2);

/** Part de l'anneau encore pleine (1 = plein, 0 = vide), lue sur l'arc ambre. */
function filled() {
    const circles = screen.container.queryAll((node) => node.props.strokeDashoffset !== undefined);
    const offset = Number(circles[circles.length - 1].props.strokeDashoffset);
    return 1 - offset / CIRCUMFERENCE;
}

const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('RestRing', () => {
    it('se vide en continu entre deux secondes, pas par crans', async () => {
        await render(<RestRing label="Repos" remainingSeconds={10} totalSeconds={10} />);
        expect(filled()).toBeCloseTo(1, 2);

        await advance(500);
        expect(filled()).toBeCloseTo(0.95, 1);
        expect(filled()).toBeLessThan(0.99);
        expect(filled()).toBeGreaterThan(0.91);

        await advance(500);
        expect(filled()).toBeCloseTo(0.9, 2);
    });

    it('enchaîne sans à-coup quand la seconde suivante arrive', async () => {
        await render(<RestRing label="Repos" remainingSeconds={10} totalSeconds={10} />);
        await advance(1000);
        await screen.rerender(<RestRing label="Repos" remainingSeconds={9} totalSeconds={10} />);

        await advance(500);
        expect(filled()).toBeLessThan(0.89);
        expect(filled()).toBeGreaterThan(0.81);
    });

    it('repart du plein pour un nouveau compte à rebours', async () => {
        await render(<RestRing label="Repos" remainingSeconds={2} totalSeconds={10} />);
        await advance(1000);
        await screen.rerender(<RestRing label="Placement" remainingSeconds={5} totalSeconds={5} />);

        expect(filled()).toBeCloseTo(1, 2);
    });

    it("garde des chiffres de largeur fixe pour que le temps ne se décale pas", async () => {
        await render(<RestRing label="Repos" remainingSeconds={11} totalSeconds={60} />);
        expect(screen.getByText('0:11')).toHaveStyle({ fontVariant: ['tabular-nums'] });
    });

    it('annonce le temps restant aux lecteurs d’écran', async () => {
        await render(<RestRing label="Repos" remainingSeconds={42} totalSeconds={60} />);
        expect(screen.getByRole('timer', { name: 'Repos, 42 secondes restantes' })).toBeOnTheScreen();
    });
});
