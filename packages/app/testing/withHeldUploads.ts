import { useContainer } from '@nzyme/vue-ioc/useContainer.js';
import type { Decorator } from '@storybook/vue3-vite';
import { defineComponent, h } from 'vue';

import { AttachmentUploadError } from '@/attachments/AttachmentUploadError.js';
import { UploadAttachmentCommand } from '@/services/UploadAttachmentCommand.js';

/**
 * A story whose attachment uploads never end: each runs until its editor goes, which cancels it. For a caller's
 * uploading state, which holds back what it sends meanwhile.
 */
export function withHeldUploads(): Decorator {
    return story => {
        const Story = story();
        return defineComponent({
            setup() {
                useContainer().set(
                    UploadAttachmentCommand,
                    ({ signal }) =>
                        new Promise((_resolve, reject) => {
                            signal.addEventListener('abort', () => reject(new AttachmentUploadError('aborted')));
                        }),
                );
                return () => h(Story);
            },
        });
    };
}
