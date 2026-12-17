import Checkbox from '@/Components/Checkbox';
import InputError from '@/Components/InputError';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { type PageProps } from '@/types';
import { ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { FormEventHandler, useEffect, useState } from 'react';

interface PortfolioSlide {
    id?: number;
    src: string;
    title: string;
    category: string;
    location: string;
    caption: string;
}

const DEFAULT_FALLBACK_SLIDE: PortfolioSlide = {
    src: '/project-covers/rumah-tropis.png',
    title: 'Merancang ruang yang bernilai.',
    category: 'Arsitektur & Interior',
    location: 'Bandung, Indonesia',
    caption: 'Ruang kerja terpadu tim perencanaan, interior, dan konstruksi RIM Projects.',
};

export default function Login({
    status,
    canResetPassword,
    portfolios = [],
}: {
    status?: string;
    canResetPassword: boolean;
    portfolios?: PortfolioSlide[];
}) {
    const slides = portfolios.length > 0 ? portfolios : [DEFAULT_FALLBACK_SLIDE];
    const { studio } = usePage<PageProps>().props;
    const companyLogo = studio?.logo_url || '/rim-projects-logo.png';
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false as boolean,
    });

    const [activeSlide, setActiveSlide] = useState(0);
    const [showPassword, setShowPassword] = useState(false);

    useEffect(() => {
        if (slides.length <= 1) return;
        const timer = window.setInterval(() => {
            setActiveSlide((prev) => (prev + 1) % slides.length);
        }, 5000);
        return () => window.clearInterval(timer);
    }, [slides.length]);

    const goPrev = () => {
        setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
    };

    const goNext = () => {
        setActiveSlide((prev) => (prev + 1) % slides.length);
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    const currentSlide = slides[activeSlide] ?? slides[0];

    return (
        <>
            <Head title="Masuk" />

            <div className="min-h-dvh bg-[#EEF1F3] text-[#151A1C] md:p-4 lg:p-6">
                <div className="mx-auto grid min-h-dvh max-w-[1440px] grid-cols-1 md:min-h-[calc(100dvh-2rem)] md:grid-cols-12 md:gap-5 lg:min-h-[calc(100dvh-3rem)]">
                    {/* Left: Minimal Architectural Portfolio Showcase */}
                    <div className="relative md:col-span-6 lg:col-span-7">
                        <div className="relative h-60 w-full overflow-hidden bg-[#131C20] sm:h-72 md:h-full md:min-h-[580px] md:rounded-[26px] md:shadow-sm">
                            {slides.map((slide, index) => (
                                <img
                                    key={slide.src}
                                    src={slide.src}
                                    alt={slide.title}
                                    className={`absolute inset-0 h-full w-full object-cover transition-all duration-1000 ease-out ${
                                        index === activeSlide
                                            ? 'scale-100 opacity-100'
                                            : 'scale-105 opacity-0'
                                    }`}
                                />
                            ))}

                            {/* Petrol-charcoal editorial scrim */}
                            <div className="absolute inset-0 bg-gradient-to-t from-[#0F191D]/90 via-[#0F191D]/25 to-[#0F191D]/30" />

                            {/* Top: Pure White RIM Logo + Optional Minimal Slide Arrows */}
                            <div className="absolute inset-x-0 top-0 flex items-center justify-between p-5 sm:p-7">
                                <img
                                    src={companyLogo}
                                    alt={studio?.name || 'RIM Projects'}
                                    width={705}
                                    height={354}
                                    className="h-7 w-auto object-contain brightness-0 invert sm:h-8"
                                />

                                {slides.length > 1 && (
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={goPrev}
                                            aria-label="Slide sebelumnya"
                                            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/25 text-white backdrop-blur-md transition hover:bg-black/45"
                                        >
                                            <ChevronLeft strokeWidth={1.75} className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={goNext}
                                            aria-label="Slide berikutnya"
                                            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/25 text-white backdrop-blur-md transition hover:bg-black/45"
                                        >
                                            <ChevronRight strokeWidth={1.75} className="h-4 w-4" />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Bottom Editorial Caption */}
                            <div className="absolute inset-x-0 bottom-0 p-5 pb-9 sm:p-8 lg:p-10">
                                <div className="max-w-lg">
                                    <p className="text-[11px] font-medium tracking-[0.14em] text-[#B8D8DA] uppercase">
                                        {currentSlide.category}
                                        {currentSlide.location ? ` · ${currentSlide.location}` : ''}
                                    </p>
                                    <h2 className="mt-2 text-xl font-medium tracking-tight text-white sm:text-2xl lg:text-[30px] lg:leading-tight">
                                        {currentSlide.title}
                                    </h2>
                                    {currentSlide.caption && (
                                        <p className="mt-2 hidden text-xs leading-relaxed text-white/75 sm:block sm:text-sm">
                                            {currentSlide.caption}
                                        </p>
                                    )}
                                </div>

                                {slides.length > 1 && (
                                    <div className="mt-5 flex items-center gap-1.5">
                                        {slides.map((slide, idx) => (
                                            <button
                                                key={slide.src}
                                                type="button"
                                                onClick={() => setActiveSlide(idx)}
                                                aria-label={`Pilih slide ${idx + 1}`}
                                                className={`h-1 rounded-full transition-all duration-300 ${
                                                    idx === activeSlide
                                                        ? 'w-8 bg-white'
                                                        : 'w-2 bg-white/35 hover:bg-white/65'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right: Clean Minimal Login Card */}
                    <div className="relative z-10 -mt-5 flex flex-col justify-between rounded-t-[26px] border border-slate-200/70 bg-white px-6 pt-8 pb-7 shadow-sm md:col-span-6 md:mt-0 md:h-full md:rounded-[26px] md:px-10 md:py-10 lg:col-span-5 lg:px-12">
                        {/* Minimal Brand Header */}
                        <div className="flex items-center gap-3">
                            <img
                                src={companyLogo}
                                alt={studio?.name || 'RIM Projects'}
                                width={705}
                                height={354}
                                className="h-8 w-auto object-contain"
                            />
                            <span className="h-5 w-px bg-slate-200" aria-hidden="true" />
                            <div className="leading-tight">
                                <p className="text-xs font-semibold tracking-tight text-[#151A1C]">
                                    RIM Workspace
                                </p>
                                <p className="text-[11px] text-slate-400">
                                    Studio &amp; Konstruksi
                                </p>
                            </div>
                        </div>

                        {/* Centered Simple Form */}
                        <div className="my-auto py-8">
                            <div className="mb-7">
                                <h1 className="text-2xl font-medium tracking-tight text-[#151A1C] sm:text-[28px]">
                                    Masuk
                                </h1>
                                <p className="mt-1.5 text-sm text-slate-500">
                                    Gunakan email dan kata sandi akun internal Anda.
                                </p>
                            </div>

                            {status && (
                                <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                                    {status}
                                </div>
                            )}

                            <form onSubmit={submit} className="space-y-4">
                                <div>
                                    <label
                                        htmlFor="email"
                                        className="mb-1.5 block text-xs font-medium text-slate-600"
                                    >
                                        Email
                                    </label>
                                    <input
                                        id="email"
                                        type="email"
                                        name="email"
                                        value={data.email}
                                        autoComplete="username"
                                        autoFocus
                                        required
                                        placeholder="nama@rimstudio.com"
                                        onChange={(e) => setData('email', e.target.value)}
                                        className="h-11 w-full rounded-xl border border-slate-200/90 bg-[#F8FAFB] px-4 text-sm text-[#151A1C] transition outline-none placeholder:text-slate-400 focus:border-[#46797B] focus:bg-white focus:ring-2 focus:ring-[#46797B]/20"
                                    />
                                    <InputError message={errors.email} className="mt-1.5" />
                                </div>

                                <div>
                                    <div className="mb-1.5 flex items-center justify-between">
                                        <label
                                            htmlFor="password"
                                            className="block text-xs font-medium text-slate-600"
                                        >
                                            Kata Sandi
                                        </label>
                                        {canResetPassword && (
                                            <Link
                                                href={route('password.request')}
                                                className="text-xs font-medium text-[#46797B] hover:underline"
                                            >
                                                Lupa kata sandi?
                                            </Link>
                                        )}
                                    </div>
                                    <div className="relative">
                                        <input
                                            id="password"
                                            type={showPassword ? 'text' : 'password'}
                                            name="password"
                                            value={data.password}
                                            autoComplete="current-password"
                                            required
                                            placeholder="Masukkan kata sandi"
                                            onChange={(e) => setData('password', e.target.value)}
                                            className="h-11 w-full rounded-xl border border-slate-200/90 bg-[#F8FAFB] pr-11 pl-4 text-sm text-[#151A1C] transition outline-none placeholder:text-slate-400 focus:border-[#46797B] focus:bg-white focus:ring-2 focus:ring-[#46797B]/20"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            aria-label={
                                                showPassword
                                                    ? 'Sembunyikan kata sandi'
                                                    : 'Lihat kata sandi'
                                            }
                                            className="absolute top-1/2 right-3.5 -translate-y-1/2 text-slate-400 transition hover:text-[#151A1C]"
                                        >
                                            {showPassword ? (
                                                <EyeOff strokeWidth={1.65} className="h-4 w-4" />
                                            ) : (
                                                <Eye strokeWidth={1.65} className="h-4 w-4" />
                                            )}
                                        </button>
                                    </div>
                                    <InputError message={errors.password} className="mt-1.5" />
                                </div>

                                <div className="pt-0.5">
                                    <label className="inline-flex cursor-pointer items-center gap-2">
                                        <Checkbox
                                            name="remember"
                                            checked={data.remember}
                                            onChange={(e) =>
                                                setData(
                                                    'remember',
                                                    (e.target.checked || false) as false,
                                                )
                                            }
                                        />
                                        <span className="text-xs text-slate-500">
                                            Ingat sesi saya
                                        </span>
                                    </label>
                                </div>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-full bg-gradient-to-r from-[#131C20] via-[#1B353C] to-[#46797B] px-5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 focus-visible:ring-2 focus-visible:ring-[#46797B]/35 focus-visible:outline-none disabled:opacity-50"
                                >
                                    {processing ? 'Memproses...' : 'Masuk'}
                                </button>
                            </form>
                        </div>

                        {/* Minimal Copyright Footer */}
                        <p className="text-center text-[11px] text-slate-400 md:text-left">
                            © {new Date().getFullYear()} RIM Projects · Bandung
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
