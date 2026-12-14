import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Icons } from '../components/Icons'

const registerSchema = z
  .object({
    nombre: z
      .string()
      .min(1, 'El nombre es requerido')
      .min(2, 'Mínimo 2 caracteres')
      .regex(/^[a-zA-ZáéíóúñÑ\s]+$/, 'Solo se permiten letras'),
    apellido: z
      .string()
      .min(1, 'El apellido es requerido')
      .min(2, 'Mínimo 2 caracteres')
      .regex(/^[a-zA-ZáéíóúñÑ\s]+$/, 'Solo se permiten letras'),
    correo: z
      .string()
      .min(1, 'El correo es requerido')
      .email('Ingresa un correo válido'),
    password: z
      .string()
      .min(1, 'La contraseña es requerida')
      .min(8, 'Mínimo 8 caracteres'),
    confirmar: z
      .string()
      .min(1, 'Debes confirmar la contraseña'),
  })
  .refine(data => data.password === data.confirmar, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmar'],
  })

export default function RegisterForm({ onSubmit, cargando, error, isActive }) {
  const [mostrarPassword, setMostrarPassword] = useState(false)

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      nombre: '',
      apellido: '',
      correo: '',
      password: '',
      confirmar: '',
    },
  })

  useEffect(() => {
    if (isActive) setFocus('nombre')
  }, [isActive, setFocus])

  const loading = cargando || isSubmitting

  return (
    <form className="login-form login-form--register" onSubmit={handleSubmit(onSubmit)} noValidate>
      {error && (
        <div key={error} className="error-alert error-alert--visible" role="alert">
          <Icons.AlertCircle aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      <div className="form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="reg-nombre">Nombres</label>
          <input
            id="reg-nombre"
            className={`form-control${errors.nombre ? ' form-control--error' : ''}`}
            placeholder="Nombres"
            {...register('nombre')}
            autoComplete="given-name"
          />
          {errors.nombre && (
            <p key={errors.nombre.message} className="field-error field-error--visible">
              {errors.nombre.message}
            </p>
          )}
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="reg-apellido">Apellidos</label>
          <input
            id="reg-apellido"
            className={`form-control${errors.apellido ? ' form-control--error' : ''}`}
            placeholder="Apellidos"
            {...register('apellido')}
            autoComplete="family-name"
          />
          {errors.apellido && (
            <p key={errors.apellido.message} className="field-error field-error--visible">
              {errors.apellido.message}
            </p>
          )}
        </div>
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="reg-correo">Correo Electrónico</label>
        <input
          id="reg-correo"
          type="email"
          className={`form-control${errors.correo ? ' form-control--error' : ''}`}
          placeholder="correo@ejemplo.com"
          {...register('correo')}
          autoComplete="email"
        />
        {errors.correo && (
          <p key={errors.correo.message} className="field-error field-error--visible">
            {errors.correo.message}
          </p>
        )}
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="reg-password">Contraseña</label>
        <div className="password-wrapper">
          <input
            id="reg-password"
            type={mostrarPassword ? 'text' : 'password'}
            className={`form-control${errors.password ? ' form-control--error' : ''}`}
            placeholder="Mínimo 8 caracteres"
            {...register('password')}
            autoComplete="new-password"
          />
          <button
            type="button"
            className="password-toggle"
            onClick={() => setMostrarPassword(p => !p)}
            aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            {mostrarPassword ? <Icons.EyeOff size={20} /> : <Icons.Eye size={20} />}
          </button>
        </div>
        {errors.password && (
          <p key={errors.password.message} className="field-error field-error--visible">
            {errors.password.message}
          </p>
        )}
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="reg-confirmar">Confirmar Contraseña</label>
        <input
          id="reg-confirmar"
          type="password"
          className={`form-control${errors.confirmar ? ' form-control--error' : ''}`}
          placeholder="Repite la contraseña"
          {...register('confirmar')}
          autoComplete="new-password"
        />
        {errors.confirmar && (
          <p key={errors.confirmar.message} className="field-error field-error--visible">
            {errors.confirmar.message}
          </p>
        )}
      </div>
      <p className="info-box">
        El registro público crea una cuenta con rol <strong>Socio</strong> para acceder al portal de consulta. Para otros perfiles contacte a la administración.
      </p>
      <button
        type="submit"
        className={`btn btn-accent btn--full${loading ? ' btn--loading' : ''}`}
        disabled={loading}
      >
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true" />
            <span>Procesando...</span>
          </>
        ) : 'Crear mi cuenta'}
      </button>
    </form>
  )
}
