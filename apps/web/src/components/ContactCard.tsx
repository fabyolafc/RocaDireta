import type { Contact } from '../types/demand'

/** Contato liberado pela API só entre as partes, depois do aceite. */
export function ContactCard({ contact, title }: { contact: Contact; title: string }) {
  const phoneDigits = contact.phone?.replace(/\D/g, '')
  return (
    <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm">
      <p className="font-semibold text-green-900">{title}</p>
      <p className="text-stone-800">{contact.name}</p>
      <p>
        <a className="text-green-800 underline" href={`mailto:${contact.email}`}>
          {contact.email}
        </a>
      </p>
      {contact.phone && phoneDigits && (
        <p>
          <a className="text-green-800 underline" href={`tel:${phoneDigits}`}>
            {contact.phone}
          </a>
        </p>
      )}
    </div>
  )
}
