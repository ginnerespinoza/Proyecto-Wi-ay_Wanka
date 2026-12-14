export default function AuthTabs({ activeTab, onChange }) {
  return (
    <div className="auth-tabs" role="tablist">
      <button
        role="tab"
        aria-selected={activeTab === 'login'}
        className={`auth-tab ${activeTab === 'login' ? 'auth-tab--active' : ''}`}
        onClick={() => onChange('login')}
      >
        Ingresar
      </button>
      <button
        role="tab"
        aria-selected={activeTab === 'registro'}
        className={`auth-tab ${activeTab === 'registro' ? 'auth-tab--active' : ''}`}
        onClick={() => onChange('registro')}
      >
        Registrarse
      </button>
    </div>
  )
}
