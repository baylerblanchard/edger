class AuthenticationController < ApplicationController
  ALLOWED_SIGNUP_ROLES = %w[homeowner provider].freeze

  # POST /auth/login
  def login
    email = params[:email].to_s.strip.downcase
    @user = User.find_by("LOWER(email) = ?", email)

    if @user&.authenticate(params[:password])
      token = JsonWebToken.encode(user_id: @user.id)
      time = Time.now + 24.hours.to_i
      render json: {
        token: token,
        exp: time.strftime("%m-%d-%Y %H:%M"),
        username: @user.email,
        role: @user.role,
        user_id: @user.id
      }, status: :ok
    else
      render json: { error: 'unauthorized' }, status: :unauthorized
    end
  end

  # POST /auth/signup
  def signup
    role = params[:role].to_s
    safe_role = ALLOWED_SIGNUP_ROLES.include?(role) ? role : 'homeowner'

    @user = User.new(
      email: params[:email].to_s.strip.downcase,
      password: params[:password],
      role: safe_role
    )

    if @user.save
      token = JsonWebToken.encode(user_id: @user.id)
      time = Time.now + 24.hours.to_i
      render json: {
        token: token,
        exp: time.strftime("%m-%d-%Y %H:%M"),
        username: @user.email,
        role: @user.role,
        user_id: @user.id
      }, status: :created
    else
      render json: { errors: @user.errors.full_messages }, status: :unprocessable_entity
    end
  end
end
