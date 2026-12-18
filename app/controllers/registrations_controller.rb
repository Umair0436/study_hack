class RegistrationsController < InertiaController
  allow_unauthenticated_access only: %i[ new create ]
  rate_limit to: 5, within: 10.minutes, only: :create,
             with: -> { redirect_to new_registration_path, alert: "Too many sign-ups. Try again in a few minutes." }

  def new
    return redirect_to root_path if authenticated?

    render inertia: "auth/Signup"
  end

  def create
    user = User.new(params.permit(:name, :email_address, :password, :theme))

    if user.save
      start_new_session_for user
      redirect_to root_path, notice: "Welcome to StudyHack, #{user.name}."
    else
      redirect_to new_registration_path,
                  inertia: { errors: user.errors.to_hash.transform_values(&:first) }
    end
  end
end
