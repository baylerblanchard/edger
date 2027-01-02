class AddYardAndPaymentFields < ActiveRecord::Migration[8.1]
  def change
    add_column :service_requests, :payment_method, :string, default: "card", null: false
    add_column :service_requests, :yard_size, :string, default: "medium"
    add_column :service_requests, :yard_sqft, :integer
    add_column :users, :venmo_handle, :string
  end
end
