class ServiceRequestsController < ApplicationController
  before_action :authorize_request
  before_action :set_service_request, only: %i[ show update destroy ]

  SERIALIZE_INCLUDES = {
    review: {},
    provider: { only: [:id, :email, :venmo_handle] }
  }.freeze

  # GET /service_requests
  def index
    @service_requests = ServiceRequest.includes(:review, :provider).order(created_at: :desc)
    @service_requests = @service_requests.where(status: params[:status]) if params[:status].present?

    if params[:provider_id].present?
      provider_id = @current_user.admin? ? params[:provider_id] : @current_user.id
      @service_requests = @service_requests.where(provider_id: provider_id)
    end

    if params[:user_id].present?
      user_id = @current_user.admin? ? params[:user_id] : @current_user.id
      @service_requests = @service_requests.where(user_id: user_id)
    end

    render json: @service_requests, include: SERIALIZE_INCLUDES
  end

  # GET /service_requests/1
  def show
    unless @current_user.admin? ||
           @service_request.user_id == @current_user.id ||
           @service_request.provider_id == @current_user.id ||
           (@current_user.provider? && @service_request.status == 'pending')
      return render json: { error: 'Forbidden' }, status: :forbidden
    end

    render json: @service_request, include: SERIALIZE_INCLUDES
  end

  # POST /service_requests
  def create
    @service_request = @current_user.service_requests.new(create_service_request_params)
    @service_request.status = 'pending'
    @service_request.payment_status = :pending

    if @service_request.save
      render json: @service_request, include: SERIALIZE_INCLUDES, status: :created, location: @service_request
    else
      render json: @service_request.errors, status: :unprocessable_content
    end
  end

  # PATCH/PUT /service_requests/1
  def update
    requested_status = service_request_params[:status]

    if @service_request.status == 'pending' && requested_status == 'accepted'
      unless @current_user.provider? || @current_user.admin?
        return render json: { error: 'Only providers can accept jobs' }, status: :forbidden
      end

      @service_request.provider = @current_user
      @service_request.status = 'accepted'
    elsif requested_status == 'completed'
      unless @service_request.provider_id == @current_user.id || @current_user.admin?
        return render json: { error: 'Only the assigned provider can complete this job' }, status: :forbidden
      end

      @service_request.status = 'completed'
      @service_request.after_picture = service_request_params[:after_picture] if service_request_params[:after_picture].present?
    elsif requested_status == 'cancelled'
      unless @service_request.user_id == @current_user.id || @current_user.admin?
        return render json: { error: 'Only the homeowner can cancel this request' }, status: :forbidden
      end

      @service_request.status = 'cancelled'
    else
      unless @service_request.user_id == @current_user.id || @current_user.admin?
        return render json: { error: 'Forbidden' }, status: :forbidden
      end

      @service_request.assign_attributes(service_request_params)
    end

    if @service_request.save
      if @service_request.status == 'accepted' && @service_request.saved_change_to_status?
        Notification.create(
          user: @service_request.user,
          title: "Request Accepted",
          message: "Your #{@service_request.service_type} request has been accepted by a provider.",
          link: "/dashboard",
          related: @service_request
        )
      end

      if @service_request.status == 'completed' && @service_request.saved_change_to_status?
        Notification.create(
          user: @service_request.user,
          title: "Request Completed",
          message: "Your #{@service_request.service_type} request has been completed.",
          link: "/dashboard",
          related: @service_request
        )
      end

      render json: @service_request, include: SERIALIZE_INCLUDES
    else
      render json: @service_request.errors, status: :unprocessable_content
    end
  end

  # DELETE /service_requests/1
  def destroy
    unless @service_request.user_id == @current_user.id || @current_user.admin?
      return render json: { error: 'Forbidden' }, status: :forbidden
    end

    @service_request.destroy!
    head :no_content
  end

  private
    def set_service_request
      @service_request = ServiceRequest.find(params.expect(:id))
    end

    def create_service_request_params
      params.expect(service_request: [
        :service_type,
        :address,
        :scheduled_date,
        :price,
        :payment_method,
        :yard_size,
        :yard_sqft,
        :latitude,
        :longitude,
        :before_picture
      ])
    end

    def service_request_params
      params.expect(service_request: [
        :service_type,
        :status,
        :address,
        :scheduled_date,
        :price,
        :payment_method,
        :yard_size,
        :yard_sqft,
        :latitude,
        :longitude,
        :before_picture,
        :after_picture
      ])
    end
end
