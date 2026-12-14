import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Icons } from '../components/Icons'

const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'El correo es requerido')
    .email('Ingresa un correo válido'),
  password: z
    .string()
    .min(1, 'La contraseña es requerida'),
})

export default function LoginForm({ onSubmit, cargando, error, success, emailPrefill, isActive }) {
  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: emailPrefill || '', password: '' },
  })

  useEffect(() => {
    if (emailPrefill) setValue('email', emailPrefill)
  }, [emailPrefill, setValue])

  useEffect(() => {
    if (isActive) setFocus('email')
  }, [isActive, setFocus])

  const loading = cargando || isSubmitting

  return (
    <form className="login-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {error && (
        <div key={error} className="error-alert error-alert--visible" role="alert">
          <Icons.AlertCircle aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="success-message" role="status">
          <Icons.CheckCircle aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}
      <div className="form-group">
        <label className="form-label" htmlFor="login-email">Correo Institucional</label>
        <input
          id="login-email"
          type="email"
          className={`form-control${errors.email ? ' form-control--error' : ''}`}
          placeholder="ejemplo@winay.com"
          {...register('email')}
          autoComplete="email"
        />
        {errors.email && (
          <p key={errors.email.message} className="field-error field-error--visible">
            {errors.email.message}
          </p>
        )}
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="login-password">Contraseña</label>
        <input
          id="login-password"
          type="password"
          className={`form-control${errors.password ? ' form-control--error' : ''}`}
          placeholder="••••••••"
          {...register('password')}
          autoComplete="current-password"
        />
        {errors.password && (
          <p key={errors.password.message} className="field-error field-error--visible">
            {errors.password.message}
          </p>
        )}
      </div>
      <button
        type="submit"
        className={`btn btn-primary btn--full${loading ? ' btn--loading' : ''}`}
        disabled={loading}
      >
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true" />
            <span>Verificando...</span>
          </>
        ) : 'Acceder ahora'}
      </button>
    </form>
  )
}
