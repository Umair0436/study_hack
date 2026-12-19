# The "Turn off daily reminders" link in the reminder email. Works without logging in:
# the link carries a signed token. Opening it asks first (mail scanners open links on their own);
# the button, or a mail app's one-click unsubscribe, turns reminders off.
class RemindersController < InertiaController
  allow_unauthenticated_access
  skip_forgery_protection only: :destroy
  rate_limit to: 20, within: 1.minute, with: -> { head :too_many_requests }

  def show
    user = User.find_by_token_for(:reminders_off, params[:token].to_s)
    render inertia: "auth/RemindersOff", props: {
      token: params[:token].to_s,
      valid: user.present?,
      off: user ? !user.daily_reminders : false
    }
  end

  def destroy
    user = User.find_by_token_for(:reminders_off, params[:token].to_s)
    return head :not_found unless user

    user.update!(daily_reminders: false)
    if request.inertia?
      redirect_to reminders_off_path(token: params[:token]), notice: "Daily reminders are off."
    else
      head :no_content
    end
  end
end
