import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ConfirmDialog } from '../ConfirmDialog';

function renderDialog(visible = true) {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(
        <ConfirmDialog
            visible={visible}
            title="Quitter la séance ?"
            message="La progression ne sera pas enregistrée."
            confirmLabel="Quitter"
            onConfirm={onConfirm}
            onCancel={onCancel}
        />
    );
    return { onConfirm, onCancel };
}

describe('ConfirmDialog', () => {
    it('affiche le titre et le message', () => {
        renderDialog();
        expect(screen.getByRole('header', { name: 'Quitter la séance ?' })).toBeOnTheScreen();
        expect(screen.getByText('La progression ne sera pas enregistrée.')).toBeOnTheScreen();
    });

    it('confirme et annule', () => {
        const { onConfirm, onCancel } = renderDialog();
        fireEvent.press(screen.getByRole('button', { name: 'Quitter' }));
        fireEvent.press(screen.getByRole('button', { name: 'Annuler' }));
        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it("n'affiche rien quand il est masqué", () => {
        renderDialog(false);
        expect(screen.queryByText('Quitter la séance ?')).toBeNull();
    });
});
