# "Forgot password": email a reset link, then let the student choose a new password.
class PasswordsController < InertiaController
  allow_unauthenticated_access
  rate_limit to: 5, within: 10.minutes, only: :create,
             with: -> { redirect_to new_password_path, alert: "Too many requests. Try again in a few minutes." }
  rate_limit to: 10, within: 10.minutes, only: :update,
             with: -> { redirect_to new_password_path, alert: "Too many attempts. Try again in a few minutes." }

  before_action :find_user_by_token, only: %i[ edit update ]

  def new
    render inertia: "auth/ForgotPassword"
  end

  def create
    if (user = User.find_by(email_address: params[:email_address].to_s.strip.downcase))
      PasswordsMailer.reset(user).deliver_later
    end

    # Same answer either way, so nobody can use this to find out who has an account.
    redirect_to new_session_path, notice: "If that email has an account, we've sent a link to reset the password. Check your inbox."
  end

  def edit
    render inertia: "auth/ResetPassword", props: { token: params[:token] }
  end

  def update
    if params[:password].blank?
      return redirect_to edit_password_path(params[:token]), inertia: { errors: { password: "Type a new password." } }
    end

    if @user.update(params.permit(:password, :password_confirmation))
      @user.sessions.destroy_all # log out everywhere, in case someone else had access
      redirect_to new_session_path, notice: "Password changed. Log in with your new password."
    else
      errors = @user.errors.to_hash.transform_values(&:first)
      errors[:password_confirmation] = "The two passwords don't match." if errors[:password_confirmation]
      redirect_to edit_password_path(params[:token]), inertia: { errors: errors }
    end
  end

  private

  def find_user_by_token
    @user = User.find_by_password_reset_token!(params[:token])
  rescue ActiveSupport::MessageVerifier::InvalidSignature
    redirect_to new_password_path, alert: "That reset link is invalid or has expired. Ask for a new one."
  end
end
