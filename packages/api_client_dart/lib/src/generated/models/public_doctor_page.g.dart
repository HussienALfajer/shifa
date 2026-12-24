// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_doctor_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicDoctorPage _$PublicDoctorPageFromJson(Map<String, dynamic> json) =>
    PublicDoctorPage(
      address: json['address'] as String,
      branch: json['branch'] == null
          ? null
          : PublicBranch.fromJson(json['branch'] as Map<String, dynamic>),
      branches: (json['branches'] as List<dynamic>)
          .map((e) => PublicBranchChoice.fromJson(e as Map<String, dynamic>))
          .toList(),
      clinicName: json['clinicName'] as String,
      days: (json['days'] as List<dynamic>)
          .map((e) => PublicFreeDay.fromJson(e as Map<String, dynamic>))
          .toList(),
      doctor: PublicDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
      next: json['next'] == null
          ? null
          : NextFree.fromJson(json['next'] as Map<String, dynamic>),
      others: (json['others'] as List<dynamic>)
          .map((e) => PublicOtherDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
      phone: json['phone'] as String?,
    );

Map<String, dynamic> _$PublicDoctorPageToJson(PublicDoctorPage instance) =>
    <String, dynamic>{
      'address': instance.address,
      'branch': instance.branch,
      'branches': instance.branches,
      'clinicName': instance.clinicName,
      'days': instance.days,
      'doctor': instance.doctor,
      'next': instance.next,
      'others': instance.others,
      'phone': instance.phone,
    };
