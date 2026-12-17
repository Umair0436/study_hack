class AccountsController < InertiaController
  def show
    render inertia: "Account"
  end

  def update
    if Current.user.update(params.permit(:name))
      redirect_to account_path, notice: "Saved."
    else
      redirect_to account_path, inertia: { errors: Current.user.errors.to_hash.transform_values(&:first) }
    end
  end
end
