class ServiceRequest < ApplicationRecord
  PAYMENT_METHODS = %w[card cash venmo].freeze
  YARD_SIZES = %w[small medium large xl custom].freeze

  belongs_to :user
  belongs_to :provider, class_name: 'User', optional: true
  has_one :review, dependent: :destroy
  has_one :conversation, dependent: :destroy

  has_one_attached :before_picture
  has_one_attached :after_picture

  enum :payment_status, { pending: 0, paid: 1 }

  validates :service_type, presence: true
  validates :address, presence: true
  validates :scheduled_date, presence: true
  validates :price, numericality: { greater_than: 0 }, allow_nil: false
  validates :payment_method, inclusion: { in: PAYMENT_METHODS }
  validates :yard_size, inclusion: { in: YARD_SIZES }, allow_blank: true
  validates :yard_sqft, numericality: { only_integer: true, greater_than: 0 }, allow_nil: true

  before_validation :set_defaults
  before_validation :geocode_address, on: :create

  def before_picture_url
    return nil unless before_picture.attached?
    base_url = ENV.fetch("API_BASE_URL", "http://localhost:3001")
    Rails.application.routes.url_helpers.rails_blob_url(before_picture, host: base_url)
  end

  def after_picture_url
    return nil unless after_picture.attached?
    base_url = ENV.fetch("API_BASE_URL", "http://localhost:3001")
    Rails.application.routes.url_helpers.rails_blob_url(after_picture, host: base_url)
  end

  def as_json(options = {})
    existing_methods = Array(options[:methods])
    super(options.merge(
      methods: (existing_methods + [:before_picture_url, :after_picture_url]).uniq
    ))
  end

  private

  def set_defaults
    self.payment_method = "card" if payment_method.blank?
    self.yard_size = "medium" if yard_size.blank?
  end

  def geocode_address
    if address.present? && (latitude.nil? || longitude.nil?)
      lat, lng = GeocodingService.geocode(address)
      self.latitude = lat
      self.longitude = lng
    end
  end
end
