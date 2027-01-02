class UsersController < ApplicationController
  before_action :authorize_request
  before_action :set_user, only: %i[ show update destroy ]
  before_action :require_admin, only: %i[ index create destroy ]
  before_action :require_owner_or_admin, only: %i[ update ]

  # GET /users
  def index
    @users = User.all
    render json: @users
  end

  # GET /users/1
  def show
    render json: @user, include: {
      provided_reviews: {
        include: {
          reviewer: { only: [:id, :email] }
        }
      }
    }, methods: [:average_rating, :total_earnings, :profile_picture_url]
  end

  # POST /users
  def create
    @user = User.new(user_params)

    if @user.save
      render json: @user, status: :created, location: @user
    else
      render json: @user.errors, status: :unprocessable_content
    end
  end

  # PATCH/PUT /users/1
  def update
    if @user.update(user_params)
      render json: @user, methods: [:average_rating, :total_earnings, :profile_picture_url]
    else
      render json: @user.errors, status: :unprocessable_content
    end
  end

  # DELETE /users/1
  def destroy
    @user.destroy!
    head :no_content
  end

  private
    def set_user
      @user = User.find(params.expect(:id))
    end

    def require_admin
      unless @current_user.admin?
        render json: { error: 'Forbidden' }, status: :forbidden
      end
    end

    def require_owner_or_admin
      unless @current_user.id == @user.id || @current_user.admin?
        render json: { error: 'Forbidden' }, status: :forbidden
      end
    end

    def user_params
      permitted = [:email, :password, :profile_picture, :venmo_handle]
      permitted << :role if @current_user&.admin?
      params.expect(user: permitted)
    end
end
