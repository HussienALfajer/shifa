// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_branch_price.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServiceBranchPrice _$ServiceBranchPriceFromJson(Map<String, dynamic> json) =>
    ServiceBranchPrice(
      branchId: json['branchId'] as String,
      price: Money.fromJson(json['price'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$ServiceBranchPriceToJson(ServiceBranchPrice instance) =>
    <String, dynamic>{'branchId': instance.branchId, 'price': instance.price};
