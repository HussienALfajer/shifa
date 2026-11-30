// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_branch_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateBranchRequest _$UpdateBranchRequestFromJson(Map<String, dynamic> json) =>
    UpdateBranchRequest(
      address: json['address'] as String?,
      areaId: json['areaId'] as String?,
      cityId: json['cityId'] as String?,
      expectedUpdatedAt: json['expectedUpdatedAt'] == null
          ? null
          : DateTime.parse(json['expectedUpdatedAt'] as String),
      name: json['name'] as String?,
      phone: json['phone'] as String?,
      timeZone: json['timeZone'] as IanaTimeZone?,
    );

Map<String, dynamic> _$UpdateBranchRequestToJson(
  UpdateBranchRequest instance,
) => <String, dynamic>{
  'address': ?instance.address,
  'areaId': ?instance.areaId,
  'cityId': ?instance.cityId,
  'expectedUpdatedAt': ?instance.expectedUpdatedAt?.toIso8601String(),
  'name': ?instance.name,
  'phone': ?instance.phone,
  'timeZone': ?instance.timeZone,
};
