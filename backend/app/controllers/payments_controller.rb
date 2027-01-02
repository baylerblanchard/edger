class PaymentsController < ApplicationController
  before_action :authorize_request, except: [:webhook]

  def create
    service_request = ServiceRequest.find(params[:service_request_id])

    if service_request.user_id != @current_user.id
      return render json: { error: 'Not authorized' }, status: :unauthorized
    end

    if service_request.paid?
      return render json: { error: 'Request already paid' }, status: :unprocessable_entity
    end

    if service_request.price.nil? || service_request.price <= 0
      return render json: { error: 'Invalid price' }, status: :unprocessable_entity
    end

    if Stripe.api_key.blank?
      return render json: { error: 'Stripe secret key is not configured on the server. You can pay in person with Cash or Venmo instead.' }, status: :service_unavailable
    end

    begin
      amount = (service_request.price * 100).to_i

      intent = Stripe::PaymentIntent.create({
        amount: amount,
        currency: 'usd',
        metadata: { service_request_id: service_request.id },
        automatic_payment_methods: { enabled: true },
      })

      service_request.update!(stripe_payment_intent_id: intent.id, payment_method: 'card')

      render json: { clientSecret: intent.client_secret, paymentIntentId: intent.id }
    rescue Stripe::StripeError => e
      render json: { error: e.message }, status: :unprocessable_entity
    end
  end

  def confirm
    service_request = ServiceRequest.find(params[:service_request_id])

    if service_request.user_id != @current_user.id && !@current_user.admin?
      return render json: { error: 'Not authorized' }, status: :forbidden
    end

    return render json: service_request, status: :ok if service_request.paid?

    intent_id = params[:payment_intent_id].presence || service_request.stripe_payment_intent_id
    if intent_id.blank? || intent_id != service_request.stripe_payment_intent_id
      return render json: { error: 'Invalid payment intent' }, status: :unprocessable_entity
    end

    begin
      intent = Stripe::PaymentIntent.retrieve(intent_id)
      if intent.status == 'succeeded'
        mark_request_paid(service_request)
        render json: service_request, status: :ok
      else
        render json: { error: "Payment not completed (status: #{intent.status})" }, status: :unprocessable_entity
      end
    rescue Stripe::StripeError => e
      render json: { error: e.message }, status: :unprocessable_entity
    end
  end

  def confirm_in_person
    service_request = ServiceRequest.find(params[:service_request_id])

    is_participant = service_request.user_id == @current_user.id ||
                     service_request.provider_id == @current_user.id ||
                     @current_user.admin?
    unless is_participant
      return render json: { error: 'Not authorized' }, status: :forbidden
    end

    unless service_request.status == 'completed'
      return render json: { error: 'Service request must be completed before marking paid' }, status: :unprocessable_entity
    end

    return render json: service_request, status: :ok if service_request.paid?

    requested_method = params[:payment_method].to_s.downcase
    method_to_use = %w[cash venmo].include?(requested_method) ? requested_method : service_request.payment_method
    unless %w[cash venmo].include?(method_to_use)
      return render json: { error: 'In-person confirmation requires cash or venmo payment method' }, status: :unprocessable_entity
    end

    service_request.update!(payment_method: method_to_use, payment_status: :paid)

    label = method_to_use == 'venmo' ? 'Venmo' : 'Cash'
    amount_str = format('%.2f', service_request.price)

    if @current_user.id == service_request.user_id && service_request.provider.present?
      Notification.create(
        user: service_request.provider,
        title: "#{label} Payment Sent",
        message: "Homeowner marked $#{amount_str} paid via #{label} for #{service_request.address}.",
        link: "/provider",
        related: service_request
      )
    elsif @current_user.id == service_request.provider_id && service_request.user.present?
      Notification.create(
        user: service_request.user,
        title: "#{label} Payment Confirmed",
        message: "Your provider confirmed receiving $#{amount_str} via #{label} for #{service_request.address}.",
        link: "/dashboard",
        related: service_request
      )
    end

    render json: service_request, status: :ok
  end

  def webhook
    payload = request.body.read
    sig_header = request.env['HTTP_STRIPE_SIGNATURE']
    endpoint_secret = ENV['STRIPE_WEBHOOK_SECRET']

    if endpoint_secret.blank?
      return render json: { error: 'Webhook secret not configured' }, status: :service_unavailable
    end

    begin
      event = Stripe::Webhook.construct_event(payload, sig_header, endpoint_secret)
    rescue JSON::ParserError, Stripe::SignatureVerificationError => e
      return render json: { error: e.message }, status: :bad_request
    end

    if event.type == 'payment_intent.succeeded'
      payment_intent = event.data.object
      service_request = ServiceRequest.find_by(stripe_payment_intent_id: payment_intent.id) ||
                        ServiceRequest.find_by(id: payment_intent.metadata['service_request_id'])
      mark_request_paid(service_request) if service_request
    end

    head :ok
  end

  private

  def mark_request_paid(service_request)
    return if service_request.paid?

    service_request.update!(payment_status: :paid)

    if service_request.provider.present?
      Notification.create(
        user: service_request.provider,
        title: "Payment Received",
        message: "Payment of $#{'%.2f' % service_request.price} received for #{service_request.service_type} at #{service_request.address}.",
        link: "/provider",
        related: service_request
      )
    end
  end
end
