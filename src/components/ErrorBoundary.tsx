import React from 'react';
import { FullScreenMessage } from './FullScreenMessage';

interface Props {
    children: React.ReactNode;
}

interface State {
    error: Error | null;
}

// Filet de sécurité : évite un crash total de l'app sur une erreur de rendu inattendue
export class ErrorBoundary extends React.Component<Props, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('Erreur non interceptée dans l\'arbre React :', error, info.componentStack);
    }

    render() {
        if (this.state.error) {
            return <FullScreenMessage title="Une erreur est survenue" message={this.state.error.message} />;
        }

        return this.props.children;
    }
}
