import { ArrowRight } from 'lucide-react'
import { Button } from '../ui/Controls'
import { ParkingIllustration } from './ParkingIllustration'

export function LandingHero({
  onLogin,
  onRegister
}: {
  onLogin: () => void
  onRegister: () => void
}): React.JSX.Element {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-container landing-hero-grid">
        <div className="landing-copy">
          <h1 id="landing-title" className="landing-title">
            Quản lý bãi đỗ xe
            <br />
            <span className="landing-title-accent">thông minh</span>, hiệu quả.
          </h1>
          <p className="landing-description">
            Theo dõi tình trạng bãi đỗ, quản lý phương tiện ra vào, thẻ RFID và thiết bị IoT trong
            một hệ thống tập trung.
          </p>
          <div className="landing-actions">
            <Button
              variant="primary"
              size="lg"
              className="landing-cta-primary"
              onClick={onLogin}
            >
              <span>Đăng nhập</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="landing-cta-secondary"
              onClick={onRegister}
            >
              Tạo tài khoản
            </Button>
          </div>
        </div>
        <div className="landing-visual" aria-hidden="true">
          <div className="landing-visual-stage">
            <ParkingIllustration />
          </div>
        </div>
      </div>
    </section>
  )
}
