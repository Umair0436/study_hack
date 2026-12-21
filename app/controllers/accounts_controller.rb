class AccountsController < InertiaController
  # Changing the password or email, or deleting the account, asks for the current password.
  # Limit guesses so a stolen session can't brute-force it.
  rate_limit to: 10, within: 3.minutes, only: %i[ password email destroy ],
             with: -> { redirect_to account_path, alert: "Too many attempts. Try again in a few minutes." }

  def show
    render inertia: "Account", props: {
      theme: Current.user.theme,
      daily_reminders: Current.user.daily_reminders,
      daily_goal: Current.user.daily_goal,
      daily_goals: User::DAILY_GOALS,
      uploads_left: Deck.uploads_left_today(Current.user),
      upload_limit: Deck::DAILY_UPLOAD_LIMIT
    }
  end

  def update
    if Current.user.update(params.permit(:name))
      redirect_to account_path, notice: "Saved."
    else
      fail_with Current.user.errors
    end
  end

  def password
    attrs = params.permit(:password, :password_confirmation).merge(password_challenge: params[:current_password].to_s)

    if attrs[:password].blank?
      fail_with password: "Type a new password."
    elsif Current.user.update(attrs)
      # Log out everywhere else, in case someone else knew the old password.
      Current.user.sessions.where.not(id: Current.session.id).destroy_all
      redirect_to account_path, notice: "Password changed."
    else
      fail_with Current.user.errors
    end
  end

  def email
    if Current.user.update(email_address: params[:email_address].to_s, password_challenge: params[:current_password].to_s)
      redirect_to account_path, notice: "Email changed."
    else
      fail_with Current.user.errors
    end
  end

  def theme
    if Current.user.update(theme: params[:theme].to_s)
      head :no_content
    else
      head :unprocessable_entity
    end
  end

  def reminders
    Current.user.update!(daily_reminders: ActiveModel::Type::Boolean.new.cast(params[:daily_reminders]) || false)
    head :no_content
  end

  def goal
    if Current.user.update(daily_goal: params[:daily_goal].to_i)
      head :no_content
    else
      head :unprocessable_entity
    end
  end

  def destroy
    unless Current.user.authenticate(params[:current_password].to_s)
      return fail_with current_password: "That password isn't right."
    end

    user = Current.user
    terminate_session
    user.destroy
    redirect_to new_session_path, notice: "Your account and all your study sets were deleted.", status: :see_other
  end

  private

  # Send form errors back to the page. `password_challenge` is Rails' name for the current-password check.
  def fail_with(errors)
    errors = errors.to_hash.transform_values { |v| Array(v).first } unless errors.is_a?(Hash)
    errors = errors.transform_keys(&:to_s)
    if (challenge = errors.delete("password_challenge"))
      errors["current_password"] = challenge == "is invalid" ? "That password isn't right." : challenge
    end
    errors["password_confirmation"] = "The two passwords don't match." if errors["password_confirmation"]
    redirect_to account_path, inertia: { errors: errors }
  end
end
