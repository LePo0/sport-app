import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Stepper } from '../Stepper';

async function renderStepper(props: Partial<React.ComponentProps<typeof Stepper>> = {}) {
    const onDecrement = jest.fn();
    const onIncrement = jest.fn();
    await render(
        <Stepper
            label="Tours"
            value="3"
            onDecrement={onDecrement}
            onIncrement={onIncrement}
            decrementLabel="Retirer un tour"
            incrementLabel="Ajouter un tour"
            {...props}
        />
    );
    return { onDecrement, onIncrement };
}

describe('Stepper', () => {
    it('affiche le libellé et la valeur', async () => {
        await renderStepper();
        expect(screen.getByText('Tours')).toBeOnTheScreen();
        expect(screen.getByText('3')).toBeOnTheScreen();
    });

    it('appelle les callbacks via les boutons accessibles', async () => {
        const { onDecrement, onIncrement } = await renderStepper();
        await fireEvent.press(screen.getByRole('button', { name: 'Ajouter un tour' }));
        await fireEvent.press(screen.getByRole('button', { name: 'Retirer un tour' }));
        expect(onIncrement).toHaveBeenCalledTimes(1);
        expect(onDecrement).toHaveBeenCalledTimes(1);
    });

    it('désactive le bouton moins quand canDecrement est faux', async () => {
        const { onDecrement } = await renderStepper({ canDecrement: false });
        const minus = screen.getByRole('button', { name: 'Retirer un tour' });
        expect(minus).toBeDisabled();
        await fireEvent.press(minus);
        expect(onDecrement).not.toHaveBeenCalled();
    });
});
