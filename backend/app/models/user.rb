class User < ApplicationRecord
  has_secure_password
  has_many :service_requests
  has_many :provided_reviews, class_name: 'Review', foreign_key: 'provider_id'
  has_many :written_reviews, class_name: 'Review', foreign_key: 'reviewer_id'
  has_many :notifications, dependent: :destroy
  has_one_attached :profile_picture

  enum :role, { homeowner: 'homeowner', provider: 'provider', admin: 'admin' }

  validates :email, presence: true, uniqueness: { case_sensitive: false }
  validates :password, presence: true, length: { minimum: 6 }, if: -> { new_record? || !password.nil? }
  before_validation :normalize_venmo_handle

  scope :homeowners, -> { where(role: 'homeowner') }
  scope :providers, -> { where(role: 'provider') }
  scope :admins, -> { where(role: 'admin') }

  def as_json(options = {})
    existing_except = Array(options[:except]).map(&:to_sym)
    super(options.merge(except: (existing_except + [:password_digest]).uniq))
  end

  def average_rating
    return 0 if provided_reviews.empty?
    provided_reviews.average(:rating).to_f.round(1)
  end

  def total_earnings
    ServiceRequest.where(provider: self, status: 'completed').sum(:price).to_f
  end

  def profile_picture_url
    return nil unless profile_picture.attached?
    base_url = ENV.fetch("API_BASE_URL", "http://localhost:3001")
    Rails.application.routes.url_helpers.rails_blob_url(profile_picture, host: base_url)
  end

  def is_admin?
    admin?
  end

  private

  def normalize_venmo_handle
    return if venmo_handle.nil?
    cleaned = venmo_handle.to_s.strip.sub(/\A@+/, "")
    self.venmo_handle = cleaned.presence
  end
end
