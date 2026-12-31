import { MapPin, Phone, Mail, Clock } from 'lucide-react';

export default function Contact() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="font-display text-4xl text-navy-800">Contact Us</h1>
      <p className="mt-3 text-charcoal-700/70">Questions about fabrics, bulk orders or deliveries? Reach the Rajesh Fabrics team.</p>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {[
          { icon: MapPin, title: 'Visit us', lines: ['Shop address to be announced', 'Hyderabad, Telangana, India'] },
          { icon: Phone, title: 'Call us', lines: ['+91 40 0000 0000', 'Mon–Sat, 10am–8pm'] },
          { icon: Mail, title: 'Email', lines: ['hello@rajeshfabrics.example', 'We reply within 24 hours'] },
          { icon: Clock, title: 'Business hours', lines: ['Monday – Saturday', '10:00 AM – 8:00 PM IST'] },
        ].map(({ icon: Icon, title, lines }) => (
          <div key={title} className="rounded-sm border border-ivory-200 bg-white p-6">
            <Icon className="text-gold-600" size={22} />
            <h2 className="mt-3 font-display text-lg text-navy-800">{title}</h2>
            {lines.map((l) => <p key={l} className="mt-1 text-sm text-charcoal-700/70">{l}</p>)}
          </div>
        ))}
      </div>
    </div>
  );
}
