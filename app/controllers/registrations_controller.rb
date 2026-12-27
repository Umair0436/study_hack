# Sign up in two steps: fill in the form, then type the 6-digit code we email.
# The account is only created once the code matches.
class RegistrationsController < InertiaController
  allow_unauthenticated_access only: %i[ new create verify confirm resend ]
  # A whole class can share one internet address (campus Wi-Fi, a mobile network), so what one person can do is
  # counted by their email or sign-up. The limit by address only stops floods.
  # Each needs its own name: limits without one add to the same counter.
  rate_limit to: 60, within: 10.minutes, only: :create, name: "address",
             with: -> { redirect_to new_registration_path, alert: "Too many sign-ups. Try again in a few minutes." }
  rate_limit to: 5, within: 10.minutes, only: :create, name: "email", by: -> { params[:email_address].to_s.strip.downcase.presence || request.remote_ip },
             with: -> { redirect_to new_registration_path, alert: "Too many sign-ups. Try again in a few minutes." }
  rate_limit to: 10, within: 10.minutes, only: :confirm, name: "confirm", by: -> { session[:pending_signup_id] || request.remote_ip },
             with: -> { redirect_to verify_registration_path, alert: "Too many tries. Wait a few minutes and try again." }
  rate_limit to: 3, within: 10.minutes, only: :resend, name: "resend", by: -> { session[:pending_signup_id] || request.remote_ip },
             with: -> { redirect_to verify_registration_path, alert: "We've sent a few codes already. Check your inbox (and spam) or try again in a few minutes." }

  before_action :redirect_if_signed_in, only: %i[ new verify ]
  before_action :find_pending_signup, only: %i[ verify confirm resend ]

  def new
    render inertia: "auth/Signup"
  end

  def create
    user = User.new(params.permit(:name, :email_address, :password, :theme))

    if user.valid?
      pending, code = PendingSignup.start_for(user)
      SignupMailer.code(pending, code).deliver_later
      session[:pending_signup_id] = pending.id
      redirect_to verify_registration_path
    else
      redirect_to new_registration_path,
                  inertia: { errors: user.errors.to_hash.transform_values(&:first) }
    end
  end

  def verify
    render inertia: "auth/VerifyEmail", props: { email_address: @pending.email_address }
  end

  def confirm
    if @pending.expired?
      return redirect_to verify_registration_path, inertia: { errors: { code: "That code has expired. Send a new one." } }
    end
    if @pending.too_many_attempts?
      return redirect_to verify_registration_path, inertia: { errors: { code: "Too many wrong codes. Send a new one." } }
    end

    unless @pending.verify(params[:code])
      message = @pending.too_many_attempts? ? "Too many wrong codes. Send a new one." : "That code isn't right. Check the email and try again."
      return redirect_to verify_registration_path, inertia: { errors: { code: message } }
    end

    user = @pending.build_user
    if user.save
      @pending.destroy
      session.delete(:pending_signup_id)
      start_new_session_for user
      UserMailer.welcome(user).deliver_later
      redirect_to root_path, notice: "Welcome to StudyHack, #{user.name}."
    else
      # e.g. someone else finished signing up with this email in the meantime
      @pending.destroy
      session.delete(:pending_signup_id)
      redirect_to new_registration_path, inertia: { errors: user.errors.to_hash.transform_values(&:first) }
    end
  end

  def resend
    SignupMailer.code(@pending, @pending.new_code!).deliver_later
    redirect_to verify_registration_path, notice: "We sent a new code to #{@pending.email_address}."
  end

  private

  def redirect_if_signed_in
    redirect_to root_path if authenticated?
  end

  def find_pending_signup
    @pending = PendingSignup.find_by(id: session[:pending_signup_id])
    redirect_to new_registration_path, alert: "Sign up first, then we'll email you a code." unless @pending
  end
end
