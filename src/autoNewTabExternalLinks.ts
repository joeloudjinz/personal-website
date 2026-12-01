import type { RehypePlugin } from '@astrojs/markdown-remark';
import { visit } from 'unist-util-visit';

interface Options {
	domain: string;
}

export const autoNewTabExternalLinks: RehypePlugin = (options?: Options) => {
	const siteDomain = options?.domain ?? '';

	return (tree: unknown, file: { path?: string }) => {
		// A post's own links say they open a new tab (spec 3.11); the project pages' chapters are left as they are.
		const say = String(file.path ?? '').replace(/\\/g, '/').includes('/src/content/blog/');

		visit(tree, (node: any) => {
			if (node.type != 'element') {
				return;
			}

			const element = node;

			if (!isAnchor(element)) {
				return;
			}

			const url = getUrl(element);

			if (isExternal(url, siteDomain)) {
				element.properties!['target'] = '_blank';
				element.properties!['rel'] = 'noopener';
				if (say) element.children.push({ type: 'element', tagName: 'span', properties: { className: ['sp-vh'] }, children: [{ type: 'text', value: ' (opens in a new tab)' }] });
			}
		});
	};
};

const isAnchor = (element: any) => element.tagName == 'a' && element.properties && 'href' in element.properties;

const getUrl = (element: any) => {
	if (!element.properties) {
		return '';
	}

	const url = element.properties['href'];

	if (!url) {
		return '';
	}

	return url.toString();
};

const isExternal = (url: string, domain: string) => {
	return url.startsWith('http') && !url.includes(domain);
};
