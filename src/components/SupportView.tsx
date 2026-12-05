import React, { useState } from 'react';
import { UserProfile } from '../types/amigo';
import { LifeBuoy, Mail, Phone, MessageSquare, CheckCircle2, HelpCircle, Building2, ShieldAlert } from 'lucide-react';
import { Button } from './ui/Button';

interface SupportViewProps {
  currentUser: UserProfile;
}

export const SupportView: React.FC<SupportViewProps> = ({ currentUser }) => {
  const [category, setCategory] = useState('Consulta general');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const mailtoHref = `mailto:amigoappdev.uy@gmail.com?subject=${encodeURIComponent(
    `Soporte - ${category}`
  )}&body=${encodeURIComponent(message.trim())}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMessage = message.trim();
    if (!trimmedMessage || sending) return;

    setErrorMsg('');
    setSending(true);
    try {
      const res = await fetch('/api/support/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          message: trimmedMessage,
          userEmail: currentUser.email,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data?.error || 'No se pudo enviar el correo automáticamente. Puedes enviarlo desde tu app de correo.'
        );
        return;
      }

      setSubmitted(true);
      setMessage('');
    } catch {
      setErrorMsg('No se pudo conectar con el servidor de correo. Puedes enviarlo desde tu app de correo.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="w-full min-h-[calc(100vh-130px)] bg-gradient-to-br from-amber-50/80 via-orange-50/30 to-rose-50/40 pb-28 px-4 py-6 max-w-4xl mx-auto">
      <div className="bg-white/90 backdrop-blur-xl border border-amber-200/80 rounded-3xl p-6 shadow-xl mb-6">
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full bg-amber-600 text-white font-extrabold text-[10px] uppercase tracking-wider inline-flex items-center gap-1">
            <LifeBuoy className="w-3 h-3" />
            Centro de Soporte
          </span>
        </div>
        <h2 className="text-2xl font-black text-slate-900">Soporte y Ayuda AMIGO</h2>
        <p className="text-xs text-slate-600 mt-1">
          ¿Necesitas asistencia con un reporte, cuenta de veterinaria o tu perfil? Estamos para ayudarte.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-white/95 border border-amber-200/80 rounded-3xl p-5 shadow-md space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-amber-600" />
            Enviar consulta a Soporte
          </h3>

          {submitted ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-xs font-extrabold text-emerald-900">¡Mensaje enviado con éxito!</p>
              <p className="text-[11px] text-emerald-700">
                Responderemos a {currentUser.email} a la brevedad.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSubmitted(false);
                  setErrorMsg('');
                }}
                className="text-xs py-1.5 mt-1"
              >
                Enviar otra consulta
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Motivo</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:border-amber-500"
                >
                  <option value="Consulta general">Consulta general</option>
                  <option value="Solicitar cuenta de Negocio / Veterinaria">Solicitar cuenta de Negocio / Veterinaria</option>
                  <option value="Problema con un reporte o mapa">Problema con un reporte o mapa</option>
                  <option value="Problema técnico en la app">Problema técnico en la app</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Mensaje</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Cuéntanos en qué podemos ayudarte..."
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-slate-50 text-xs font-medium text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl space-y-2">
                  <p className="text-xs font-semibold text-rose-800">{errorMsg}</p>
                  <a
                    href={mailtoHref}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-800 hover:text-orange-700 underline"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Enviar desde mi aplicación de correo</span>
                  </a>
                </div>
              )}

              <Button type="submit" disabled={sending} fullWidth className="text-xs py-2.5">
                {sending ? 'Enviando mensaje...' : 'Enviar Mensaje'}
              </Button>
            </form>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-white/95 border border-amber-200/80 rounded-3xl p-5 shadow-md space-y-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-amber-600" />
              Canales de Contacto Directo
            </h3>
            <div className="space-y-2.5 text-xs text-slate-700">
              <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-amber-50/70 border border-amber-100">
                <Mail className="w-4 h-4 text-amber-600 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Correo de Soporte</span>
                  <span className="font-extrabold text-slate-900 break-all">amigoappdev.uy@gmail.com</span>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-amber-50/70 border border-amber-100">
                <Phone className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Atención Comunitaria</span>
                  <span className="font-extrabold text-slate-900">+598 99 000 111</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white/95 border border-amber-200/80 rounded-3xl p-5 shadow-md space-y-2.5">
            <h3 className="text-sm font-black text-slate-900">Preguntas Frecuentes</h3>
            <div className="text-xs text-slate-600 space-y-2">
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <p><strong className="text-slate-800">¿Cómo reporto una mascota?</strong> Toca el botón central <strong className="text-amber-700">+</strong> en el menú inferior para crear una alerta.</p>
              </div>
              <div className="flex items-start gap-2">
                <Building2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p><strong className="text-slate-800">¿Cómo registro mi veterinaria?</strong> Envíanos un mensaje seleccionando "Solicitar cuenta de Negocio / Veterinaria".</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
