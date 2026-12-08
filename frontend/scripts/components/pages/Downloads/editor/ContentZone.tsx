import React, { useEffect, useCallback, useRef } from 'react';
import Loader from '@components/ui/Loader';
import { useEditor, EditorContent } from '@tiptap/react';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import Bold from '@tiptap/extension-bold';
import Italic from '@tiptap/extension-italic';
import BulletList from '@tiptap/extension-bullet-list';
import OrderedList from '@tiptap/extension-ordered-list';
import ListItem from '@tiptap/extension-list-item';
import History from '@tiptap/extension-history';
import Placeholder from '@tiptap/extension-placeholder';
import Button from '@components/ui/Button';
import styled from 'styled-components';
import { sanitizeContent } from './sanitizeContent';

const ZoneWrapper = styled.div`
    position: relative;
    border: 1px solid var(--border-default-grey);
    border-radius: 0;
    overflow: hidden;
    margin-bottom: 2rem;
`;

const ZoneHeader = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    background: var(--background-alt-grey);
    border-bottom: 1px solid var(--border-default-grey);
`;

const Toolbar = styled.div`
    display: flex;
    gap: 0.7rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--border-default-grey);
    background: var(--background-default-grey);
    flex-wrap: wrap;
`;

const Icon = styled.i`
    font-size: 1.4em;
`;

const Label = styled.label`
    font-size: 0.75rem;
`;

const EditorArea = styled.div`
    padding: 1rem;
    min-height: 6.25rem;

    .ProseMirror {
        outline: none;
        min-height: 5rem;
        font-size: 0.875rem;
        line-height: 1.5rem;

        > * + * {
            margin-top: 0.75rem;
        }

        p {
            margin: 0;
            font-size: 0.875rem;
        }

        ul, ol {
            padding-left: 1.5rem;
            margin: 0.5rem 0;
        }

        li {
            margin: 0.25rem 0;

            p {
                margin: 0;
            }
        }

        .is-editor-empty:first-child::before {
            color: var(--text-mention-grey);
            content: attr(data-placeholder);
            float: left;
            height: 0;
            pointer-events: none;
            font-style: italic;
        }
    }
`;

const PrintContentBox = styled.div`
    background: var(--background-alt-blue-france);
    border-left: 4px solid var(--border-plain-blue-france);
    padding: 1rem;
    margin: 2rem 0;

    p {
        margin: 0 0 0.5rem 0;
        font-size: 0.875rem;
        line-height: 1.7;
        color: var(--text-default-grey);
    }

    p:last-child {
        margin-bottom: 0;
    }

    ul, ol {
        margin: 0.5rem 0;
        padding-left: 1.5rem;
    }

    li {
        margin: 0.25rem 0;
        font-size: 0.875rem;
        line-height: 1.6;
    }
`;

export type ContentZoneMode = 'edit' | 'print';

interface ContentZoneProps {
    content: string;
    mode: ContentZoneMode;
    placeholder?: string;
    onChange?: (content: string) => void;
}

const DEBOUNCE_DELAY = 500;

const EditableContent: React.FC<{
    content: string;
    placeholder: string;
    onChange: (content: string) => void;
}> = ({ content, placeholder, onChange }) => {
    const onChangeRef = useRef(onChange);
    const debounceRef = useRef<NodeJS.Timeout | null>(null);
    const lastSentToParentRef = useRef<string | null>(null);

    useEffect(() => {
        onChangeRef.current = onChange;
    });

    const flushPendingChanges = useCallback((currentHtml: string) => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        if (currentHtml !== lastSentToParentRef.current) {
            lastSentToParentRef.current = currentHtml;
            onChangeRef.current(currentHtml);
        }
    }, []);

    const editor = useEditor({
        extensions: [
            Document,
            Paragraph,
            Text,
            Bold,
            Italic,
            BulletList,
            OrderedList,
            ListItem,
            History,
            Placeholder.configure({
                placeholder,
                emptyEditorClass: 'is-editor-empty',
            }),
        ],
        content: content || '',
        // Tiptap v3 ne re-rend plus à chaque transaction : nécessaire pour l'état actif des boutons
        shouldRerenderOnTransaction: true,
        onUpdate: ({ editor }) => {
            const html = editor.getHTML();
            
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
            debounceRef.current = setTimeout(() => {
                flushPendingChanges(html);
            }, DEBOUNCE_DELAY);
        },
        onBlur: ({ editor }) => {
            flushPendingChanges(editor.getHTML());
        },
    }, []);

    // Sync depuis le parent (chargement initial ou changement de draft)
    useEffect(() => {
        if (!editor) return;
        
        const currentHtml = editor.getHTML();
        // Ne sync que si le contenu du parent est différent de ce qu'on a dans l'éditeur
        // ET différent de ce qu'on vient d'envoyer au parent
        if (content !== currentHtml && content !== lastSentToParentRef.current) {
            // Tiptap v3 émet un update par défaut : la sync depuis le parent ne doit pas renvoyer au parent
            editor.commands.setContent(content || '', { emitUpdate: false });
        }
    }, [content, editor]);

    // Cleanup au démontage
    useEffect(() => {
        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, []);

    const focusEditor = useCallback(() => {
        editor?.chain().focus().run();
    }, [editor]);

    if (!editor) {
        return (
            <ZoneWrapper>
                <ZoneHeader>
                    <Label className="fr-label">Commentaire</Label>
                </ZoneHeader>
                <EditorArea>
                    <Loader size={32} />
                </EditorArea>
            </ZoneWrapper>
        );
    }

    return (
        <ZoneWrapper onClick={focusEditor}>
            <ZoneHeader>
                <Label className="fr-label">Commentaire</Label>
            </ZoneHeader>
            <Toolbar onClick={(e) => e.stopPropagation()}>
                <Button
                    size="sm"
                    variant={editor.isActive('bold') ? 'primary' : 'tertiary'}
                    type="button"
                    title="Gras (Ctrl+B)"
                    onMouseDown={(e: React.MouseEvent) => {
                        e.preventDefault();
                        editor.chain().focus().toggleBold().run();
                    }}
                >
                    <Icon className="fr-icon-bold" aria-hidden="true"></Icon>
                </Button>
                <Button
                    size="sm"
                    variant={editor.isActive('italic') ? 'primary' : 'tertiary'}
                    type="button"
                    title="Italique (Ctrl+I)"
                    onMouseDown={(e: React.MouseEvent) => {
                        e.preventDefault();
                        editor.chain().focus().toggleItalic().run();
                    }}
                >
                    <Icon className="fr-icon-italic" aria-hidden="true"></Icon>
                </Button>
                <Button
                    size="sm"
                    variant={editor.isActive('bulletList') ? 'primary' : 'tertiary'}
                    type="button"
                    title="Liste à puces"
                    onMouseDown={(e: React.MouseEvent) => {
                        e.preventDefault();
                        editor.chain().focus().toggleBulletList().run();
                    }}
                >
                    <Icon className="fr-icon-list-unordered" aria-hidden="true"></Icon>
                </Button>
                <Button
                    size="sm"
                    variant={editor.isActive('orderedList') ? 'primary' : 'tertiary'}
                    type="button"
                    title="Liste numérotée"
                    onMouseDown={(e: React.MouseEvent) => {
                        e.preventDefault();
                        editor.chain().focus().toggleOrderedList().run();
                    }}
                >
                    <Icon className="fr-icon-list-ordered" aria-hidden="true"></Icon>
                </Button>
            </Toolbar>
            <EditorArea onClick={(e) => e.stopPropagation()}>
                <EditorContent editor={editor} />
            </EditorArea>
        </ZoneWrapper>
    );
};

const PrintContent: React.FC<{ content: string }> = ({ content }) => {
    if (!content || content === "<p></p>" || content.trim() === "") {
        return null;
    }
    return <PrintContentBox dangerouslySetInnerHTML={{ __html: sanitizeContent(content) }} />;
};

const ContentZone: React.FC<ContentZoneProps> = ({
    content,
    mode,
    placeholder = 'Cliquez ici pour ajouter votre commentaire...',
    onChange,
}) => {
    if (mode === 'edit') {
        if (!onChange) {
            console.warn('ContentZone: onChange is required in edit mode');
            return null;
        }
        return (
            <EditableContent
                content={content}
                placeholder={placeholder}
                onChange={onChange}
            />
        );
    }

    return <PrintContent content={content} />;
};

export default ContentZone;
