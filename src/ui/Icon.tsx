import { assetUrl } from './format'

/** Small UI art from public/assets/ui-web (light copies made by `npm run ui:optimize`). */
export function Icon({ name, className = '' }: { readonly name: string; readonly className?: string }) {
  return <img className={`ico ${className}`} src={assetUrl('ui-web', name)} alt="" aria-hidden="true" draggable={false} />
}
