class ApplicationController < ActionController::API
  def authorize_request
    header = request.headers['Authorization']
    token = header.split(' ').last if header.present?
    return render json: { error: 'Unauthorized' }, status: :unauthorized if token.blank?

    @decoded = JsonWebToken.decode(token)
    return render json: { error: 'Unauthorized' }, status: :unauthorized unless @decoded && @decoded[:user_id]

    @current_user = User.find(@decoded[:user_id])
  rescue ActiveRecord::RecordNotFound, JWT::DecodeError => e
    render json: { error: e.message }, status: :unauthorized
  end
end
